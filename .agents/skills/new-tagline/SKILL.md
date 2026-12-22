---
name: new-tagline
description: >-
  Use this skill when the user wants to add a new movie tagline question to the cinema quiz.
  Collects or asks for the movie title, poster URL, and tagline, generates 3 plausible
  incorrect choices from the same genre or theme, downloads the poster as a base64 data URI,
  appends the question to quiz/movies/taglines-v1.json (with poster.src and poster.base64),
  and formats the project with Prettier.
---

# Add New Movie Tagline Skill

This skill guides the agent in adding a new movie question to the cinema quiz (`quiz/movies/taglines-v1.json`).

## Workflow

### 1. Collect Question Details

Ensure you have all required fields. If any are missing, ask the user:

- **Movie title** (`answer`): Official French or localized release title.
- **Poster URL** (`poster.src`): Valid direct image URL of the official movie poster. It will be downloaded and embedded as a base64 data URI in `poster.base64` (used for display in `index.html`).
- **Tagline** (`tagline`): Official French poster tagline (catchphrase). If not provided, ask the user or propose the verified tagline for the movie.

### 2. Generate 3 Plausible Distractors (Choices)

Generate 3 incorrect choices that:

- Share the same genre, era, tone, or director/actors with the answer.
- Are plausible distractors so the question is engaging and not trivial.
- Are not already the answer or duplicated.

Combine the answer with the 3 distractors into an array of 4 `choices`.

### 3. Add to `quiz/movies/taglines-v1.json`

Each entry in `quiz/movies/taglines-v1.json` must follow this schema:

```json
{
  "tagline": "...",
  "answer": "...",
  "poster": {
    "src": "https://.../poster.jpg",
    "base64": "data:image/jpeg;base64,..."
  },
  "choices": ["...", "...", "...", "..."]
}
```

- `poster.src`: Original source URL of the poster.
- `poster.base64`: Full base64 data URI (`data:<mime>;base64,...`) of the downloaded image, with MIME type detected from the image content (magic bytes / `Content-Type` header). This is the field displayed by `index.html`.

Use the provided helper script, which downloads the poster image, generates the base64 data URI automatically, appends the entry, and runs Prettier:

```bash
node .agents/skills/new-tagline/scripts/add_tagline.js \
  --tagline "Tagline text" \
  --answer "Movie Title" \
  --poster "https://.../poster.jpg" \
  --choices "Choice 1,Choice 2,Choice 3,Movie Title"
```

If appending manually instead, download the image from `poster.src`, encode it as a `data:<mime>;base64,...` URI (verifying the actual MIME type, e.g. `image/webp` vs `image/jpeg`), and place it in `poster.base64` before running Prettier.

### 4. Format and Validate

Always format the codebase after adding the entry:

```bash
npm run format && npm run format:check
```

Confirm to the user that the new question has been successfully added with the generated choices and embedded base64 poster.
