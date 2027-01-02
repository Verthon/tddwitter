# Forms and fields

`Form` (`@base-ui/react/form`) + `Field` parts. Our styled parts are `Field` from `src/ui/field/Field.tsx`; reference implementation: `LoginForm` in `web/src/core/auth/components/LoginForm.tsx`.

## Anatomy

- `Field.Root name` is the key in submitted values and in `errors`.
- `onFormSubmit(values, eventDetails)` gets `{ [name]: value }`; `preventDefault()` is already called. Verified: a `textarea` control's value arrives under its `name`.
- `validationMode`: `'onSubmit'` (default), `'onBlur'`, `'onChange'`. `Field.Root validationMode` overrides the form's.
- Native constraints (`required`, `type="email"`) run before `onFormSubmit`; see `web-browser-tests` for the testing consequences.

## Client validation with zod

Return `z.flattenError(result.error).fieldErrors` as `errors`; keys match `Field.Root name`. See `LoginForm.tsx` and `web/docs/zod-mini.md`.

## Server errors (login: wrong password, register: email taken)

They show at the form, not in a field: [errors.md](../../../../docs/architecture/web/errors.md), rule 6. See the `role="alert"` text in `LoginForm.tsx`.

An error in `errors` belongs to a field. Verified: the message renders in that field's `Field.Error`, the control becomes invalid (`toBeInvalid()`, `data-invalid`), and the error disappears as soon as the user edits that field.

## Textarea (composer)

See `Field.Root name="content"` in `web/src/composer/components/CreatePostForm.tsx`. It uses the function form of `render`, needed only when you must merge handlers by hand; the element form is in [SKILL.md](../SKILL.md#render-prop).

Verified for the element form: label association and submitted value both work.

## Field validation props (from 1.10.0 `.d.ts`)

- `Field.Root validate={(value, formValues) => string | string[] | null | Promise<…>}` for per-field custom checks.
- `Field.Root disabled`, `invalid`, `name`.
- `Field.Error match="valueMissing"` shows a message only for that validity state.

These three are read from the types, not run here; verify in a spec before relying on them.

## Testing

Field + Form specs: `web-browser-tests` → "Forms (Base UI `Form` + zod)". Locate controls with `getByLabelText`; assert `toBeInvalid()` and the `Field.Error` text.
