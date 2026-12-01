Flashback background pictures.

1. Put an image here (.jpg, .png, .webp or .svg), e.g. will_flashback.jpg.
2. In content/<lang>/story/dialogue.yaml, add "image: will_flashback.jpg" to the entry
   that should show it:

   - id: will_flashback
     flashback: true
     image: will_flashback.jpg
     lines:
       - ...

The picture fills the screen behind the dialogue box while that entry plays, shown whole
over a blurred copy of itself, with a sepia tint in flashbacks. "npm run check" reports a
name that doesn't match a file here (capital letters count).
