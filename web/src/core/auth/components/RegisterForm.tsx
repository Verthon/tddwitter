import { Form } from '@base-ui/react/form';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { errorMessageKey } from 'src/core/services/errorMessageKey';
import { useTranslation } from 'src/i18n/useTranslation';
import { Button } from 'src/ui/Button/Button';
import { Field } from 'src/ui/field/Field';
import { Text } from 'src/ui/text/Text';
import * as z from 'zod/mini';
import { useRegister } from '../hooks/useRegister';

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,15}$/;
const PASSWORD_MIN_LENGTH = 15;
const PASSWORD_MAX_LENGTH = 128;

const createSchema = (t: ReturnType<typeof useTranslation>['t']) =>
  z
    .object({
      username: z.string().check(
        z.minLength(1, {
          error: t('core.auth.register.error.usernameRequired'),
          abort: true,
        }),
        z.regex(USERNAME_PATTERN, {
          error: t('core.auth.register.error.usernameFormat'),
        }),
      ),
      email: z
        .email({ error: t('core.auth.register.error.emailInvalid') })
        .check(
          z.minLength(1, {
            error: t('core.auth.register.error.emailRequired'),
          }),
        ),
      password: z
        .string()
        .check(
          z.minLength(1, t('core.auth.register.error.passwordRequired')),
          z.minLength(
            PASSWORD_MIN_LENGTH,
            t('core.auth.register.error.passwordMinLength'),
          ),
          z.maxLength(
            PASSWORD_MAX_LENGTH,
            t('core.auth.register.error.passwordMaxLength'),
          ),
        ),
      confirmPassword: z
        .string()
        .check(
          z.minLength(1, t('core.auth.register.error.confirmPasswordRequired')),
        ),
    })
    .check(
      z.refine((data) => data.password === data.confirmPassword, {
        message: t('core.auth.register.error.passwordMismatch'),
        path: ['confirmPassword'],
      }),
    );

export const RegisterForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const { register, isPending, error } = useRegister();

  const submitForm = async (formValues: Form.Values) => {
    const schema = createSchema(t);
    const result = schema.safeParse(formValues);

    if (!result.success) {
      return {
        errors: z.flattenError(result.error).fieldErrors,
      };
    }

    register({
      username: result.data.username,
      email: result.data.email,
      password: result.data.password,
    });

    return {
      errors: {},
    };
  };

  const handleSignInClick = () => {
    void navigate('/login');
  };

  return (
    <Form
      className="w-full max-w-md space-y-6"
      errors={errors}
      validationMode="onBlur"
      onFormSubmit={(formValues) => {
        void submitForm(formValues).then((response) => {
          setErrors(response.errors);
        });
      }}
    >
      <Field.Root name="username">
        <Field.Label>{t('core.auth.register.usernameLabel')}</Field.Label>
        <Field.Control type="text" autoComplete="username" required />
        <Field.Error />
      </Field.Root>

      <Field.Root name="email">
        <Field.Label>{t('core.auth.register.emailLabel')}</Field.Label>
        <Field.Control type="email" autoComplete="email" required />
        <Field.Error />
      </Field.Root>

      <Field.Root name="password">
        <Field.Label>{t('core.auth.register.passwordLabel')}</Field.Label>
        <Field.Control type="password" autoComplete="new-password" required />
        <Field.Error />
      </Field.Root>

      <Field.Root name="confirmPassword">
        <Field.Label>
          {t('core.auth.register.confirmPasswordLabel')}
        </Field.Label>
        <Field.Control type="password" autoComplete="new-password" required />
        <Field.Error />
      </Field.Root>

      {error && (
        <Text as="p" role="alert" size="sm" color="error">
          {t(errorMessageKey(error))}
        </Text>
      )}

      <div className="flex flex-col gap-3">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isDisabled={isPending}
        >
          {isPending
            ? t('core.auth.register.submitting')
            : t('core.auth.register.submitButton')}
        </Button>
      </div>

      <div className="text-center">
        <span className="text-sm text-gray-600">
          {t('core.auth.register.haveAccount')}{' '}
        </span>
        <button
          type="button"
          className="text-sm text-blue-600 hover:text-blue-700 focus:outline-none focus:underline"
          onClick={handleSignInClick}
          disabled={isPending}
        >
          {t('core.auth.register.signIn')}
        </button>
      </div>
    </Form>
  );
};
