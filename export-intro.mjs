// Export intro.html to a ready-to-install Plymouth "script" theme.
// Usage: node export-intro.mjs [width=500] [outDir=theme]
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const width = +(process.argv[2] ?? 500);
const out = resolve(process.argv[3] ?? 'theme');
const FPS = 25;                       // Plymouth refreshes at 50 Hz -> 1 frame every 2 ticks
const VB = { w: 355, h: 120 };        // viewBox of #logo
const height = Math.round((width * VB.h) / VB.w);
const NAME = 'leaderweb-intro';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Uses the browser installed by `npx playwright-core install chromium-headless-shell`,
// or any Chromium given in $CHROME.
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width, height } });
await page.goto(`file://${resolve('intro.html')}?width=${width}`);
const { duration, loopFrom } = await page.evaluate(() => ({ duration: window.DURATION, loopFrom: window.LOOP_FROM }));
const frames = Math.round(duration * FPS) + 1;
// The last frame equals frame `loopStart`, so the boot loop cycles loopStart..frames-1
const loopStart = Math.round(loopFrom * FPS) + 1;

for (let i = 0; i < frames; i++) {
  await page.evaluate(t => window.seek(t), (i * 1000) / FPS);
  await page.screenshot({
    path: `${out}/intro-${i + 1}.png`, omitBackground: true, animations: 'allow',
    clip: { x: 0, y: 0, width, height },
  });
}
await browser.close();

writeFileSync(`${out}/${NAME}.plymouth`, `[Plymouth Theme]
Name=Leader Web Intro
Description=Leader Web logo intro, then a loading bar with a light reflection until boot finishes
ModuleName=script

[script]
ImageDir=/usr/share/plymouth/themes/${NAME}
ScriptFile=/usr/share/plymouth/themes/${NAME}/${NAME}.script
`);

writeFileSync(`${out}/${NAME}.script`, `# Leader Web intro: play ${frames} frames at ${FPS} fps, then loop frames ${loopStart}-${frames - 1}.
Window.SetBackgroundTopColor(0, 0, 0);
Window.SetBackgroundBottomColor(0, 0, 0);

frame_count = ${frames};
for (i = 1; i <= frame_count; i++)
  frames[i] = Image("intro-" + i + ".png");

logo = Sprite(frames[1]);
logo.SetX(Window.GetX() + Window.GetWidth() / 2 - frames[1].GetWidth() / 2);
logo.SetY(Window.GetY() + Window.GetHeight() / 2 - frames[1].GetHeight() / 2);
logo_bottom = Window.GetY() + Window.GetHeight() / 2 + frames[1].GetHeight() / 2;
tick = 0;

fun refresh_callback() {
  global.tick++;
  f = Math.Int(global.tick / ${50 / FPS}) + 1;
  loop_start = ${loopStart};
  loop_len = global.frame_count - loop_start;
  if (f > global.frame_count) {
    k = f - loop_start;
    f = loop_start + k - Math.Int(k / loop_len) * loop_len;
  }
  global.logo.SetImage(global.frames[f]);
}
Plymouth.SetRefreshFunction(refresh_callback);

# ---- Password prompt (disk encryption) and messages ----
fun center_text(sprite, img, y) {
  sprite.SetImage(img);
  sprite.SetX(Window.GetX() + Window.GetWidth() / 2 - img.GetWidth() / 2);
  sprite.SetY(y);
  sprite.SetOpacity(1);
}

prompt_sprite = Sprite();
bullet_sprite = Sprite();
message_sprite = Sprite();

fun display_password_callback(prompt, bullets) {
  center_text(global.prompt_sprite, Image.Text(prompt, 0.8, 0.8, 0.8), global.logo_bottom + 40);
  stars = "";
  for (i = 0; i < bullets; i++) stars = stars + "*";
  if (bullets == 0) stars = " ";
  center_text(global.bullet_sprite, Image.Text(stars, 0.506, 0.957, 0.6), global.logo_bottom + 70);
}
Plymouth.SetDisplayPasswordFunction(display_password_callback);

fun display_question_callback(prompt, entry) {
  center_text(global.prompt_sprite, Image.Text(prompt, 0.8, 0.8, 0.8), global.logo_bottom + 40);
  center_text(global.bullet_sprite, Image.Text(entry + " ", 0.506, 0.957, 0.6), global.logo_bottom + 70);
}
Plymouth.SetDisplayQuestionFunction(display_question_callback);

fun display_normal_callback() {
  global.prompt_sprite.SetOpacity(0);
  global.bullet_sprite.SetOpacity(0);
}
Plymouth.SetDisplayNormalFunction(display_normal_callback);

fun message_callback(text) {
  center_text(global.message_sprite, Image.Text(text, 0.6, 0.6, 0.6), Window.GetY() + Window.GetHeight() - 60);
}
Plymouth.SetMessageFunction(message_callback);
`);

console.log(`${frames} frames ${width}x${height} @ ${FPS} fps, loop from frame ${loopStart} -> ${out}`);
