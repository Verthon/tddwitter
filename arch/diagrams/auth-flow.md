# Login flow

Server sessions: `docs/specs/login.md`, D-015.

## Log in

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant BE as Backend
    participant DB as Postgres

    User->>FE: Enter email and password
    FE->>BE: POST /api/auth/login {email, password}
    BE->>DB: Find the account by email
    DB-->>BE: Account with password hash
    BE->>BE: Check the password (Argon2id)
    BE->>BE: Create a random session ID
    BE->>DB: Save hash(session ID), account, login time
    opt The request carried a session cookie
        BE->>DB: Delete that session
    end
    BE-->>FE: 200 {id, email}<br/>Set-Cookie: __Host-session=ID (HttpOnly)
    FE-->>User: Home page
```

## A request that needs a user

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant DB as Postgres

    FE->>BE: GET /api/auth/me<br/>Cookie: __Host-session=ID
    BE->>DB: Find the session by hash(ID)
    BE->>DB: Find its account
    alt Session and account exist, used within 30 days, login within 90 days
        opt Last recorded use is a day old or more
            BE->>DB: Record the use
        end
        BE-->>FE: 200 {id, email}
    else Anything missing or too old
        BE-->>FE: 401 UNAUTHENTICATED
    end
```

## Log out

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant DB as Postgres

    FE->>BE: POST /api/auth/logout<br/>Cookie: __Host-session=ID
    BE->>DB: Delete the session with hash(ID)
    BE-->>FE: 204, the cookie is cleared
    Note over FE,DB: A copy of the old cookie now gets 401.<br/>Sessions on other devices stay.
```
