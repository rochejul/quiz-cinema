#!/usr/bin/env node

/**
 * Helper script to append a new question to `quiz/movies/taglines-v1.json`.
 * Downloads the poster image from `--poster` and embeds it as a base64 data URI.
 *
 * Usage:
 *   node .agents/skills/new-tagline/scripts/add_tagline.js \
 *     --tagline "Tagline text" \
 *     --answer "Movie Title" \
 *     --poster "https://.../poster.jpg" \
 *     --choices "Choice 1,Choice 2,Choice 3,Choice 4"
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function parseArgs() {
  const args = process.argv.slice(2);
  const params = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const val = args[i + 1];
      if (val && !val.startsWith('--')) {
        params[key] = val;
        i++;
      }
    }
  }

  return params;
}

function detectMimeFromBuffer(buf, headerType) {
  if (
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.length >= 6 && buf.toString('ascii', 0, 3) === 'GIF') {
    return 'image/gif';
  }
  if (headerType && headerType.startsWith('image/')) {
    return headerType.split(';')[0].trim();
  }
  return null;
}

async function fetchPosterAsDataUri(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const contentType = res.headers.get('content-type') || '';
  const mime = detectMimeFromBuffer(buf, contentType);
  if (!mime) {
    throw new Error(
      `URL did not return a recognized image (content-type: "${contentType}", size: ${buf.length})`
    );
  }

  return `data:${mime};base64,${buf.toString('base64')}`;
}

async function main() {
  const params = parseArgs();
  const { tagline, answer, poster, choices } = params;

  if (!tagline || !answer || !poster || !choices) {
    console.error('Error: Missing required arguments.');
    console.error(
      'Required: --tagline, --answer, --poster, --choices (comma-separated)'
    );
    process.exit(1);
  }

  const choicesList = choices
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  if (!choicesList.includes(answer)) {
    choicesList.push(answer);
  }

  if (choicesList.length !== 4) {
    console.error(
      `Error: Exactly 4 choices are required (found ${choicesList.length}).`
    );
    process.exit(1);
  }

  const quizPath = path.resolve(
    __dirname,
    '../../../../quiz/movies/taglines-v1.json'
  );
  if (!fs.existsSync(quizPath)) {
    console.error(`Error: taglines-v1.json not found at ${quizPath}`);
    process.exit(1);
  }

  const quizData = JSON.parse(fs.readFileSync(quizPath, 'utf-8'));
  if (!Array.isArray(quizData)) {
    console.error(
      'Error: quiz/movies/taglines-v1.json must contain a JSON array'
    );
    process.exit(1);
  }

  let base64;
  try {
    base64 = await fetchPosterAsDataUri(poster);
  } catch (err) {
    console.error(`Error downloading poster from ${poster}: ${err.message}`);
    process.exit(1);
  }

  quizData.push({
    tagline,
    answer,
    poster: {
      src: poster,
      base64,
    },
    choices: choicesList,
  });

  fs.writeFileSync(quizPath, `${JSON.stringify(quizData, null, 2)}\n`, 'utf-8');
  console.log(
    `Successfully added "${answer}" to quiz/movies/taglines-v1.json.`
  );

  // Auto-format using project prettier script
  try {
    execSync('npm run format', { stdio: 'inherit' });
  } catch (err) {
    console.warn('Warning: Could not run npm run format automatically.');
  }
}

main();
