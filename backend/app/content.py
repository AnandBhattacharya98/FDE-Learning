"""Loads and validates the week content files in content/."""
import json
from functools import lru_cache

from pydantic import BaseModel, Field, model_validator

from .config import get_settings


class Concept(BaseModel):
    id: str
    part: str
    title: str
    summary: str
    body: list[str]
    illustration: str | None = None


class Resource(BaseModel):
    title: str
    url: str | None = None
    note: str = ""


class ResourceGroup(BaseModel):
    group: str
    items: list[Resource]


class SubmitField(BaseModel):
    id: str
    label: str
    kind: str = Field(pattern="^(url|text)$")


class Project(BaseModel):
    id: str
    title: str
    summary: str
    steps: list[str]
    done_when: str
    submit: list[SubmitField]
    warning: str = ""


class QuizQuestion(BaseModel):
    id: str
    concept: str
    question: str
    options: list[str] = Field(min_length=2)
    answer: int
    explanation: str

    @model_validator(mode="after")
    def _answer_in_range(self):
        if not 0 <= self.answer < len(self.options):
            raise ValueError(f"{self.id}: answer index out of range")
        return self


class VoicePrompt(BaseModel):
    id: str
    concept: str
    prompt: str
    look_for: list[str]


class Illustration(BaseModel):
    id: str
    title: str
    brief: str


ITEM_TYPES = "^(overview|lesson|reading|practice|quiz|project|voice)$"


class Item(BaseModel):
    id: str
    type: str = Field(pattern=ITEM_TYPES)
    title: str
    ref: str | None = None
    refs: list[str] = []


class Module(BaseModel):
    id: str
    title: str
    summary: str = ""
    items: list[Item]


class Week(BaseModel):
    id: str
    number: int
    title: str
    goal: str
    due: str
    kickoff: str = ""
    learn: list[str] = []
    pass_percent: int = Field(default=80, ge=1, le=100)
    modules: list[Module]
    concepts: list[Concept]
    resources: list[ResourceGroup]
    projects: list[Project]
    quiz: list[QuizQuestion]
    voice_quiz: list[VoicePrompt]
    illustrations: list[Illustration]

    @model_validator(mode="after")
    def _references_resolve(self):
        concept_ids = {c.id for c in self.concepts}
        for q in [*self.quiz, *self.voice_quiz]:
            if q.concept not in concept_ids:
                raise ValueError(f"{q.id}: unknown concept {q.concept!r}")
        ids = [q.id for q in self.quiz] + [v.id for v in self.voice_quiz]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate quiz ids")

        known = {
            "lesson": concept_ids,
            "reading": {g.group for g in self.resources},
            "project": {p.id for p in self.projects},
        }
        many = {"practice": {q.id for q in self.quiz}, "quiz": {q.id for q in self.quiz},
                "voice": {v.id for v in self.voice_quiz}}
        seen = set()
        for item in self.items():
            if item.id in seen:
                raise ValueError(f"duplicate item id {item.id!r}")
            seen.add(item.id)
            if item.type in known and item.ref not in known[item.type]:
                raise ValueError(f"{item.id}: unknown {item.type} {item.ref!r}")
            if item.type in many and (not item.refs or not set(item.refs) <= many[item.type]):
                raise ValueError(f"{item.id}: bad refs {item.refs}")
        return self

    def items(self) -> list[Item]:
        return [i for m in self.modules for i in m.items]

    def item(self, item_id: str) -> Item | None:
        return next((i for i in self.items() if i.id == item_id), None)

    def public(self) -> dict:
        """The week as sent to the browser: quiz answers and explanations removed."""
        data = self.model_dump()
        data["quiz"] = [
            {"id": q.id, "concept": q.concept, "question": q.question, "options": q.options}
            for q in self.quiz
        ]
        return data


class OutlineWeek(BaseModel):
    number: int
    id: str | None = None
    title: str
    focus: str
    build: str


class Course(BaseModel):
    title: str
    subtitle: str
    weeks: list[OutlineWeek]


class GlossaryTerm(BaseModel):
    term: str
    meaning: str
    topic: str
    week: int = Field(ge=1)
    lesson: str  # id of the lesson in that week that explains the term
    link: str = ""  # filled by load_glossary: /weeks/<week id>/<lesson>
    lesson_title: str = ""  # filled by load_glossary


@lru_cache
def load_glossary() -> list[GlossaryTerm]:
    """The course-wide dictionary (content/glossary.json), A-Z."""
    raw = json.loads((get_settings().content_dir / "glossary.json").read_text(encoding="utf-8"))
    terms = [GlossaryTerm.model_validate(t) for t in raw["terms"]]
    names = [t.term.lower() for t in terms]
    if len(names) != len(set(names)):
        raise ValueError("glossary.json has a duplicate term")
    weeks = {w.number: w for w in load_weeks().values()}
    for t in terms:
        week = weeks.get(t.week)
        item = next((i for m in week.modules for i in m.items if i.id == t.lesson), None) if week else None
        if not item:
            raise ValueError(f"glossary.json: {t.term!r} points to a lesson that week {t.week} does not have")
        t.link, t.lesson_title = f"/weeks/{week.id}/{t.lesson}", item.title
    return sorted(terms, key=lambda t: t.term.lower())


@lru_cache
def load_course() -> Course:
    path = get_settings().content_dir / "course.json"
    course = Course.model_validate(json.loads(path.read_text(encoding="utf-8")))
    ids = [w.id or f"week-{w.number:02d}" for w in course.weeks]
    if len(ids) != len(set(ids)) or not set(load_weeks()) <= set(ids):
        raise ValueError("course.json week ids must be unique and cover every week-*.json")
    return course


@lru_cache
def load_weeks() -> dict[str, Week]:
    weeks: dict[str, Week] = {}
    for path in sorted(get_settings().content_dir.glob("week-*.json")):
        week = Week.model_validate(json.loads(path.read_text(encoding="utf-8")))
        weeks[week.id] = week
    return weeks


@lru_cache
def all_weeks() -> dict[str, Week]:
    """Every week in the course outline. Weeks whose lessons aren't written yet are empty shells,
    so teachers can add materials and quizzes for them ahead of time."""
    weeks = dict(load_weeks())
    for w in load_course().weeks:
        wid = w.id or f"week-{w.number:02d}"
        if wid not in weeks:
            weeks[wid] = Week(id=wid, number=w.number, title=w.title, goal=w.focus, due="", modules=[], concepts=[],
                              resources=[], projects=[], quiz=[], voice_quiz=[], illustrations=[])
    return dict(sorted(weeks.items(), key=lambda kv: kv[1].number))
