import type { RegisterRequest } from "@tddwitter/contract/auth";
import { z } from "zod";
import { localizedMessage } from "../../i18n/localizedResponse.js";
import { emailValidationConfig } from "../config/emailPassValidation.js";
import { passwordValidationConfig } from "../config/passwordValidationConfig.js";
import { usernameValidationConfig } from "../config/usernameValidationConfig.js";

export const registerMessages = {
  usernameRule: localizedMessage({ en: "Username must be 3 to 15 characters: letters a-z, numbers and _" }),
  passwordRequired: localizedMessage({ en: "Password is required" }),
  invalidEmail: localizedMessage({ en: "Invalid email format" }),
  emailMax: localizedMessage({ en: `Email must be at most ${emailValidationConfig.max} characters` }),
  passwordMin: localizedMessage({ en: `Password must be at least ${passwordValidationConfig.min} characters` }),
  passwordMax: localizedMessage({ en: `Password must be at most ${passwordValidationConfig.max} characters` }),
};

export const registerSchema = z.object({
  username: z
    .string(registerMessages.usernameRule.en)
    .regex(usernameValidationConfig.pattern, registerMessages.usernameRule.en),
  email: z
    .email(registerMessages.invalidEmail.en)
    .max(emailValidationConfig.max, registerMessages.emailMax.en),
  password: z
    .string(registerMessages.passwordRequired.en)
    .min(passwordValidationConfig.min, registerMessages.passwordMin.en)
    .max(passwordValidationConfig.max, registerMessages.passwordMax.en),
}) satisfies z.ZodType<RegisterRequest>;

export type RegisterInput = z.infer<typeof registerSchema>;
