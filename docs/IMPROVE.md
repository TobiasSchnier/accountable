# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings (record any nits left unfixed), what the person corrected, what the checks and the ui-check subagent caught, and any test that failed and then passed on a rerun. Look in `git log main..HEAD`, this change's entries in `docs/STATUS.md` and the conversation. Where nothing records one of these, say so.
2. Compare with earlier changes through the review and "Harness: improve" entries in `docs/STATUS.md`, not the other folders in `docs/changes/`. Start from the last round's "seen once" list, and check whether each correction made in earlier rounds held. For a mistake that has now happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Keep each correction to a line or two, in the file that is read when the mistake is made.
3. Remove anything out of date.
4. Add a "Harness: improve" entry to `docs/STATUS.md`: what changed, and the mistakes seen only once so far, so the next round can tell when one happens again.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
