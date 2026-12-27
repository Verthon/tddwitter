# Functional requirements: MVP

What the app does for its user. Technical choices are not here.

Labels: **Decided** = the maintainer decided it. **Built** = the code or a
locked spec already does it. **Assumed** = proposed by an agent, change it
freely.

## Scope

In: register, log in, publish a post, read the timeline, like a post, reset a
forgotten password (built last).

Next, after the MVP: delete own post, then edit own post (within 5 minutes, once,
with an "Edited" label and a public history), then follow.

Out: replies, reposts, bookmarks, notifications, search, media, direct
messages, avatars, profile editing, email verification.

## Requirements

- [Register](register.md)
- [Log in and stay logged in](session.md)
- [Publish a post](publish.md)
- [Read the timeline](timeline.md)
- [Like a post](like.md)
- [When something fails](errors.md)

Numbers are never reused or changed. The next free number is FR-34.
