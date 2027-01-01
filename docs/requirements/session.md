# Log in and stay logged in

- **FR-07** A user logs in with email and password, not with the username. (Built, `docs/specs/login.md`)
- **FR-24** A user stays logged in until 30 days without use, also with several tabs open. (Assumed)
- **FR-34** A login lasts at most 90 days, even for someone active every day. (Decided)
- **FR-25** A user can log out. Their other devices stay logged in. (Decided)
- **FR-26** A signed-out visitor who tries to publish or like is sent to log in, then lands on the home page. What they tried is not repeated. (Decided)
- **FR-27** A logged-in user sees their own username in the app. (Decided)
- **FR-30** A user who forgot their password sets a new one through a link sent to their email. Built last in the MVP; until then the "Forgot password?" button is hidden. (Decided)
- **FR-31** After asking for a reset, the visitor sees the same message whether or not the account exists. (Assumed)
- **FR-32** A reset link works once and expires after 30 minutes. (Assumed)
- **FR-33** Setting a new password logs the user out on all devices. (Assumed)
- **FR-36** A person who logs in, registers or logs out and opens another page before the answer arrives stays on that page. (Decided)
