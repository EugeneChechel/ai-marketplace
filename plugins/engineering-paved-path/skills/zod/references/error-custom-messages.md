---
title: Provide Custom Error Messages
impact: HIGH
impactDescription: Default messages like "Expected string, received number" confuse users; custom messages like "Email is required" are actionable
tags: error, messages, user-experience, validation
---

## Provide Custom Error Messages

Zod's default error messages are technical and confusing for end users. Provide custom messages that are clear, specific, and actionable. This dramatically improves user experience when validation fails.

**Incorrect (default error messages):**

```typescript
import { z } from 'zod'

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  age: z.number().min(18),
})

signupSchema.parse({ email: 'bad', password: '123', age: 15 })
// ZodError issues:
// - "Invalid email address"
// - "Too small: expected string to have >=8 characters"
// - "Too small: expected number to be >=18"
// Users see: "expected string to have >=8 characters" - what string?
```

**Correct (custom error messages, Zod 4):**

```typescript
import { z } from 'zod'

// `error` receives the issue. A missing field has `input === undefined`.
const requiredText = (label: string) =>
  z.string({
    error: (issue) =>
      issue.input === undefined ? `${label} is required` : `${label} must be text`,
  })

const signupSchema = z.object({
  email: requiredText('Email').email('Please enter a valid email address'),
  password: requiredText('Password').min(8, 'Password must be at least 8 characters'),
  age: z
    .number({
      error: (issue) =>
        issue.input === undefined ? 'Age is required' : 'Age must be a number',
    })
    .min(18, 'You must be at least 18 years old'),
})

signupSchema.safeParse({ email: 'bad', password: '123', age: 15 })
// Issues:
// - "Please enter a valid email address"
// - "Password must be at least 8 characters"
// - "You must be at least 18 years old"
```

**Zod 3 options that no longer work:** Zod 4 silently ignores `required_error`, `invalid_type_error`, and `errorMap`, so users see the default messages. Use `error` instead. Check the project's installed Zod version first: Zod 3 does not support `error`.

**Consistent messages for all schemas:**

```typescript
import { z } from 'zod'

const customError: z.core.$ZodErrorMap = (issue) => {
  if (issue.code === 'too_small' && issue.origin === 'string') {
    return `Must be at least ${issue.minimum} characters`
  }
  if (issue.code === 'invalid_type' && issue.expected === 'string') {
    return 'Must be text'
  }
  return undefined // Use Zod's default message
}

// For every schema
z.config({ customError })

// Or for one parse call
z.string().safeParse(42, { error: customError })
```

A message set on a schema takes priority over the per-parse and global ones.

**Good error message principles:**
- Say what's wrong: "Password too short" not "Invalid password"
- Say how to fix it: "at least 8 characters" not just "too short"
- Use user's language: "email" not "string field at path .email"
- Be specific: "Must be a positive number" not "Invalid"

**When NOT to use this pattern:**
- Internal development scripts where technical errors are fine
- When you'll map errors to user-facing messages in the UI layer

Reference: [Zod Error Customization](https://zod.dev/error-customization)
