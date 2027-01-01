# pixel-howl

A GitHub Action that draws your profile in pixel art, using the GitHub API:

- an animated header that turns to day or night in your time zone: shooting stars at night, birds and clouds by day
- a stats card with your level, commits, pull requests, issues, stars and top languages
- tiles for the AI tools and the stack you use
- an animated snake that eats your contribution calendar

The images are plain SVG files committed to a branch of your own repository. There is no server to go down: if a run fails, the last images stay.

<p align="center">
  <img width="100%" src="https://raw.githubusercontent.com/Carlos-vargs/Carlos-vargs/output/header.svg" alt="Day or night header" /><br />
  <img width="100%" src="https://raw.githubusercontent.com/Carlos-vargs/Carlos-vargs/output/card.svg" alt="Stats card" /><br />
  <img width="100%" src="https://raw.githubusercontent.com/Carlos-vargs/Carlos-vargs/output/snake.svg" alt="Animated contribution snake" /><br />
</p>

## Use it

In your profile repository, add `.github/pixel-howl/config.json` (see [examples/config.json](examples/config.json)) and this workflow as `.github/workflows/pixel-howl.yml`:

```yaml
name: Pixel profile

on:
  schedule:
    - cron: "7 0,12 * * *" # 06:07 and 18:07 in UTC-6: set your own hours
  workflow_dispatch:

permissions:
  contents: write

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: Carlos-vargs/pixel-howl@v1
      - uses: crazy-max/ghaction-github-pages@v4
        with:
          target_branch: output
          build_dir: dist
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Then point your README at the files:

```html
<img src="https://raw.githubusercontent.com/USER/USER/output/header.svg" alt="Header" />
<img src="https://raw.githubusercontent.com/USER/USER/output/card.svg" alt="Stats" />
<img src="https://raw.githubusercontent.com/USER/USER/output/ai.svg" alt="AI tools" />
<img src="https://raw.githubusercontent.com/USER/USER/output/stack.svg" alt="Stack" />
<img src="https://raw.githubusercontent.com/USER/USER/output/snake.svg" alt="Contribution snake" />
```

## Config

| Key | Meaning |
| --- | --- |
| `title`, `tagline` | Header text |
| `companion` | Name shown on the stats card |
| `art` | Optional pixel art for the card, relative to the config file |
| `utcOffset` | Used only if your profile does not show your local time |
| `hideLanguages` | Languages left out of the percentages |
| `ai`, `stack` | Lists of `{ "icon", "label" }` |

Icons: `claude-color`, `openai`, `githubcopilot`, `mcp`, `typescript`, `javascript`, `react`, `nextjs`, `vuejs`, `nodejs`, `tailwindcss`, `php`, `laravel`, `python`, `supabase`, `mysql`, `docker`, `linux`, `wordpress`.

To make your own art: `python3 tools/build-assets.py art photo.png art.json` (needs Pillow). The crop is tuned for a 403×620 portrait with a transparent background.

## Private activity

The default token only sees public activity. To include private work, create a personal access token with read-only access, save it as a secret in your profile repository and pass it as `token`:

```yaml
      - uses: Carlos-vargs/pixel-howl@v1
        with:
          token: ${{ secrets.PIXEL_HOWL_TOKEN }}
```

Only totals and language percentages are drawn, never repository names.

## Notes

- GitHub may start scheduled runs some minutes late, and disables schedules in public repositories after 60 days without activity.
- Day is 6:00 to 17:59. The time zone is read from your public profile page ("Display current local time").

## Develop

No dependencies, Node 20 or later.

```bash
npm test
```

## Support

Open an [issue](https://github.com/Carlos-vargs/pixel-howl/issues).

## Credits

MIT licence. Font: [Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans) (SIL OFL, with some digits redrawn). Icons rasterised from [Devicon](https://github.com/devicons/devicon) and [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT). Logos are trademarks of their owners. The snake is inspired by [Platane/snk](https://github.com/Platane/snk).
