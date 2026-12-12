"""LLM adapter (Anthropic Claude). The LLM extracts and maps; it never decides student mastery.
All outputs are schema-validated (pydantic) and constrained to the retrieved evidence ids, so the model
cannot cite outcomes it was not shown. Without ANTHROPIC_API_KEY every function returns None and callers
fall back to the deterministic rules, recording which method produced each result."""
import json, logging
from typing import Literal
from django.conf import settings
from pydantic import BaseModel, Field, ValidationError

log = logging.getLogger(__name__)


def available():
    return bool(settings.ANTHROPIC_API_KEY)


def _client():
    import anthropic
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)


def _ask_json(system, user, max_tokens=800):
    msg = _client().messages.create(model=settings.ANTHROPIC_MODEL, max_tokens=max_tokens, system=system,
                                    messages=[{"role": "user", "content": user}])
    text = "".join(b.text for b in msg.content if getattr(b, "type", "") == "text").strip()
    start, end = text.find("{"), text.rfind("}")
    return json.loads(text[start:end + 1])


class CoverageJudgement(BaseModel):
    verdict: Literal["covered", "partial", "not_covered"]
    supporting_outcomes: list[str] = Field(default_factory=list)
    reason: str = Field(max_length=600)


def judge_coverage(requirement, candidates):
    """Ask whether the shown VTU course outcomes cover the requirement. candidates: retrieved outcome dicts."""
    if not available() or not candidates:
        return None
    ids = {f"{c['course']}#{c['co']}": c for c in candidates}
    system = ("You map university course outcomes to industry skill requirements. Judge ONLY from the outcomes given. "
              "'covered' = an outcome explicitly teaches the requirement; 'partial' = related but incomplete or only implied; "
              "'not_covered' = none do. Reply with JSON only: {\"verdict\":..., \"supporting_outcomes\":[ids], \"reason\":...}")
    user = (f"Requirement: {requirement.name} – {requirement.description}\n\nCourse outcomes:\n" +
            "\n".join(f"[{i}] {c['code']} {c['title']}: {c['text']}" for i, c in ids.items()))
    try:
        j = CoverageJudgement.model_validate(_ask_json(system, user))
    except (ValidationError, ValueError, KeyError) as e:
        log.warning("LLM judgement rejected (schema): %s", e)
        return None
    except Exception as e:  # network / API errors: fall back to rules
        log.warning("LLM call failed: %s", e)
        return None
    j.supporting_outcomes = [s for s in j.supporting_outcomes if s in ids]   # drop anything not shown to the model
    if j.verdict == "covered" and not j.supporting_outcomes:
        j.verdict = "partial"
    return j.model_dump()


class JDExtraction(BaseModel):
    matched_requirements: list[str] = Field(default_factory=list)
    new_skills: list[str] = Field(default_factory=list, max_length=20)


def extract_from_jd(text, role):
    """Map a pasted job description onto a role's existing requirements; list skills not yet in the KB
    (returned as candidates pending faculty validation, never added automatically)."""
    reqs = {q.id: q for q in role.requirements.all()}
    if not available():
        return None
    system = ("Extract skill requirements from a job description. Match them to the given requirement ids; list any other "
              "concrete skills separately. JSON only: {\"matched_requirements\":[ids], \"new_skills\":[short names]}")
    user = f"Role: {role.name}\nKnown requirements:\n" + "\n".join(f"{i}: {q.name}" for i, q in reqs.items()) + f"\n\nJob description:\n{text[:8000]}"
    try:
        j = JDExtraction.model_validate(_ask_json(system, user))
    except Exception as e:
        log.warning("JD extraction failed: %s", e)
        return None
    j.matched_requirements = [i for i in j.matched_requirements if i in reqs]
    return j.model_dump()
