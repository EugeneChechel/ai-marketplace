---
title: Implement Internationalized Error Messages
impact: HIGH
impactDescription: Hardcoded English messages exclude non-English users; error maps enable localized messages for global applications
tags: error, i18n, localization, internationalization
---

## Implement Internationalized Error Messages

Hardcoded error messages in English exclude users who speak other languages. Use Zod's error maps to provide localized messages based on user locale, making your application accessible globally.

**Incorrect (hardcoded English messages):**

```typescript
import { z } from 'zod'

const userSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  age: z.number().min(18, 'You must be at least 18 years old'),
})

// French users see English errors - poor UX
```

**Correct (localized error messages):**

```typescript
import { z } from 'zod'

// Translation dictionaries
const translations = {
  en: {
    required: 'This field is required',
    invalidEmail: 'Please enter a valid email address',
    tooShort: (min: number) => `Must be at least ${min} characters`,
    tooYoung: (min: number) => `You must be at least ${min} years old`,
  },
  fr: {
    required: 'Ce champ est obligatoire',
    invalidEmail: 'Veuillez entrer une adresse email valide',
    tooShort: (min: number) => `Doit contenir au moins ${min} caractères`,
    tooYoung: (min: number) => `Vous devez avoir au moins ${min} ans`,
  },
  es: {
    required: 'Este campo es requerido',
    invalidEmail: 'Por favor ingrese un correo electrónico válido',
    tooShort: (min: number) => `Debe tener al menos ${min} caracteres`,
    tooYoung: (min: number) => `Debes tener al menos ${min} años`,
  },
} as const

type Locale = keyof typeof translations

function createErrorMap(locale: Locale): z.core.$ZodErrorMap {
  const t = translations[locale]

  return (issue) => {
    if (issue.code === 'invalid_type' && issue.input === undefined) return t.required
    if (issue.code === 'invalid_format' && issue.format === 'email') return t.invalidEmail
    if (issue.code === 'too_small' && issue.origin === 'string') {
      return t.tooShort(Number(issue.minimum))
    }
    if (issue.code === 'too_small' && issue.origin === 'number') {
      return t.tooYoung(Number(issue.minimum))
    }
    return undefined // Use the configured locale's default message
  }
}

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  age: z.number().min(18),
})

// Pass the user's locale with each parse call
const result = userSchema.safeParse(
  { name: '', email: 'bad', age: 15 },
  { error: createErrorMap('fr') }
)

// French error messages:
// - "Doit contenir au moins 1 caractères"
// - "Veuillez entrer une adresse email valide"
// - "Vous devez avoir au moins 18 ans"
```

**Built-in translations:**

```typescript
import { z } from 'zod'

// Zod 4 includes translated default messages for many languages
z.config(z.locales.fr())
```

`z.config()` changes the whole process. Use it in a browser app or a single-language server. On a server that handles several languages, pass `error` with each parse call, so that requests do not change each other's language.

**With i18n libraries:** call the library inside the error map, for example `return intl.formatMessage({ id: 'validation.tooShort' }, { min: Number(issue.minimum) })`.

**When NOT to use this pattern:**
- Internal tools used only by your team
- Single-language applications

Reference: [Zod Error Customization - Internationalization](https://zod.dev/error-customization?id=internationalization)
