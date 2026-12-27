# Register

- **FR-01** A visitor registers with an email, a password and a username. (Decided)
- **FR-02** The username never changes. (Decided)
- **FR-03** A username has 3 to 15 characters: letters, numbers and `_`. (Assumed)
- **FR-04** A username belongs to one account. `Anna` and `anna` are the same username. (Assumed)
- **FR-05** If the username is taken, the visitor is told so and keeps what they typed. (Assumed)
- **FR-06** A password has 12 to 128 characters. (Built in the api; the web form still accepts 6)
- **FR-21** Registering also logs the user in. (Assumed)
- **FR-22** If the email is taken, the visitor is told so and keeps what they typed. (Assumed)
- **FR-23** Upper and lower case in an email make no difference. (Assumed)
