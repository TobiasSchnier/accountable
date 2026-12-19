# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Follows STANDARDS.md:** the change meets the coding standards in `docs/STANDARDS.md`.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` it touches and its own `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Code the spec doesn't describe:** flag any behavior in the code that neither `docs/spec.md` nor the area files describe, so either the spec is updated or the code is taken out. Check each decision and departure that this change's `docs/STATUS.md` entry records against the spec too.
- **Area files kept up to date:** every area file whose area the change alters is updated in the same change, `docs/spec.md`'s summary, scope and index still match the area files, and nothing is said twice in different files.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.