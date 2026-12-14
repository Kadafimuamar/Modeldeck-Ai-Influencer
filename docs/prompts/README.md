# Generation prompts

The exact prompt sent for every AI-generated portrait in this repo, one file
per image. These are **not** used by the running app — the catalogue
(`backend/data/character-templates.json`) points at the finished images, and
generation sends those images as references. These files exist so any portrait
can be recreated: same prompt + same model (`gpt-image-2/text-to-image`
unless the notes say otherwise) through `backend/scripts/hiapi.mjs`.

- `*.prompt.txt` — single test and batch portraits
- `collection/` — the catalogue batch (`backend/scripts/collection.mjs`:
  master style + per-file variation)
