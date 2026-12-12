"""Retrieval over the knowledge bases (the "R" in RAG).
Lexical TF-IDF retrieval (scikit-learn) – a local index, no external vector database (team decision).
The index is built per (scheme, programme) over course titles + objectives + outcomes."""
from functools import lru_cache
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel
from curriculum.models import Course


def programme_courses(scheme, programme):
    return list(Course.objects.filter(scheme=scheme, programmes__code=programme).prefetch_related("outcomes"))


@lru_cache(maxsize=32)
def outcome_index(scheme, programme):
    docs, meta = [], []
    for c in programme_courses(scheme, programme):
        for o in c.outcomes.all():
            docs.append(f"{c.title}. {o.text}")
            meta.append({"course": c.id, "code": c.code, "title": c.title, "co": o.co, "text": o.text,
                         "semester": min(c.semesters), "semesters": c.semesters, "elective": c.is_elective,
                         "bloom": o.bloom_category})
    if not docs:
        return None, None, []
    vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    mat = vec.fit_transform(docs)
    return vec, mat, meta


def retrieve(scheme, programme, query, k=5, semesters=None, min_score=0.08):
    vec, mat, meta = outcome_index(scheme, programme)
    if vec is None:
        return []
    sims = linear_kernel(vec.transform([query]), mat).ravel()
    order = sims.argsort()[::-1]
    out = []
    for i in order:
        if sims[i] < min_score:
            break
        m = meta[i]
        if semesters and not set(m["semesters"]) & set(semesters):
            continue
        out.append({**m, "score": round(float(sims[i]), 3)})
        if len(out) >= k:
            break
    return out


def clear():
    outcome_index.cache_clear()
