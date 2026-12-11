// Export intro.html to a ready-to-install Plymouth "script" theme.
// Usage: node export-intro.mjs [width=500] [outDir=theme]
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// Same intro without the bar, for the password pause and the reversed shutdown animation.
// paused.png = loop start without the bar (finished logo, reflection off the logo).
// nobar-N.png only for intro frames where the bar is already fading in.
await page.evaluate(() => document.querySelectorAll('.bar').forEach(e => { e.style.display = 'none'; }));
const nobar = [];
for (let i = 0; i < loopStart; i++) {
  await page.evaluate(t => window.seek(t), (i * 1000) / FPS);
  const png = await page.screenshot({ omitBackground: true, animations: 'allow', clip: { x: 0, y: 0, width, height } });
  if (i === loopStart - 1) writeFileSync(`${out}/paused.png`, png);
  else if (!png.equals(readFileSync(`${out}/intro-${i + 1}.png`))) {
    writeFileSync(`${out}/nobar-${i + 1}.png`, png);
    nobar.push(i + 1);
  }
}

// End of the shutdown animation: a small dot grows out of the circle's center (same size as dot.png).
const END_FRAMES = 8;
const dotR = Math.max(1, Math.round(9 * width / 500)) / 2 / (width / VB.w);   // in viewBox units
await page.evaluate(() => {
  for (const g of document.querySelectorAll('#logo > g')) g.style.display = 'none';
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.id = 'enddot'; c.setAttribute('cx', 37.5); c.setAttribute('cy', 48.4); c.setAttribute('fill', '#81f499');
  document.getElementById('logo').appendChild(c);
});
for (let i = 1; i <= END_FRAMES; i++) {
  const p = i / END_FRAMES, r = dotR * (1 - (1 - p) ** 3);   // ease-out
  await page.evaluate(r => document.getElementById('enddot').setAttribute('r', r), r);
  await page.screenshot({ path: `${out}/end-${i}.png`, omitBackground: true, clip: { x: 0, y: 0, width, height } });
}

// Password field images: drawn as PNGs so the field shows even without fonts in the initramfs.
const k = width / 500;
const px = n => Math.max(1, Math.round(n * k));
const ui = await browser.newPage({ viewport: { width: 1000, height: 400 } });
await ui.setContent(`<style>
  body { margin:0; background:transparent; }
  div { margin:4px; }
  #field { width:${px(300)}px; height:${px(44)}px; box-sizing:border-box; border:${Math.max(1, 1.5 * k)}px solid rgba(129,244,153,.6);
           border-radius:${px(10)}px; background:#0b100c; display:flex; align-items:center; padding-left:${px(14)}px; }
  #dot { width:${px(9)}px; height:${px(9)}px; border-radius:50%; background:#81f499; }
  #cursor { width:${px(2)}px; height:${px(20)}px; border-radius:1px; background:#81f499; }
  svg.icon { display:block; }
</style>
<div id="field"><svg width="${px(14)}" height="${px(17)}" viewBox="0 0 14 17">
  <path d="M3.5 7.5V5a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#81f499" stroke-width="1.8"/>
  <rect x="0.5" y="7" width="13" height="9.5" rx="2" fill="#81f499"/></svg></div>
<div id="dot"></div><div id="cursor"></div>
<div id="keyboard"><svg class="icon" width="${px(20)}" height="${px(14)}" viewBox="0 0 20 14" fill="#999">
  <rect x="0.75" y="0.75" width="18.5" height="12.5" rx="2" fill="none" stroke="#999" stroke-width="1.5"/>
  <rect x="4" y="4" width="2" height="2"/><rect x="7.5" y="4" width="2" height="2"/><rect x="11" y="4" width="2" height="2"/>
  <rect x="14.5" y="4" width="2" height="2"/><rect x="6" y="8.5" width="8" height="1.8" rx=".9"/></svg></div>
<div id="capslock"><svg class="icon" width="${px(14)}" height="${px(16)}" viewBox="0 0 14 16">
  <path d="M7 1.2 1.5 7.5h3v3.5h5V7.5h3z" fill="none" stroke="#f4d35e" stroke-width="1.6" stroke-linejoin="round"/>
  <rect x="4.5" y="13" width="5" height="2" rx=".5" fill="#f4d35e"/></svg></div>`);
for (const id of ['field', 'dot', 'cursor'])
  await ui.locator('#' + id).screenshot({ path: `${out}/${id}.png`, omitBackground: true });
// Icons: capture the SVG itself (its <div> is page-wide)
for (const id of ['keyboard', 'capslock'])
  await ui.locator(`#${id} svg`).screenshot({ path: `${out}/${id}.png`, omitBackground: true });

await browser.close();

writeFileSync(`${out}/${NAME}.plymouth`, `[Plymouth Theme]
Name=Leader Web Intro
Description=Leader Web boot logo animation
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

# The intro without the bar: still[1..${loopStart}], ending on the finished logo (paused.png).
# Used while the password field is open and, reversed, on shutdown.
paused_img = Image("paused.png");
for (i = 1; i < ${loopStart}; i++)
  still[i] = frames[i];
${nobar.map(n => `still[${n}] = Image("nobar-${n}.png");`).join('\n')}
still[${loopStart}] = paused_img;
loop_tick = (${loopStart} - 1) * ${50 / FPS};
blink_tick = 0;

# Shutdown and reboot: play the intro in reverse, from the finished logo without the bar,
# then a small dot grows where the circle was and stays.
shutdown = 0;
if (Plymouth.GetMode() == "shutdown" || Plymouth.GetMode() == "reboot") shutdown = 1;
if (shutdown) {
  for (i = 1; i <= ${loopStart}; i++)
    reverse[${loopStart} + 1 - i] = still[i];
  for (i = 1; i <= ${END_FRAMES}; i++)
    reverse[${loopStart} + i] = Image("end-" + i + ".png");
  reverse_count = ${loopStart + END_FRAMES};
  logo.SetImage(paused_img);
}

fun refresh_callback() {
  # While the password field is open, the intro still plays to the end, then the logo holds
  # without the bar (no loop) and only the cursor blinks.
  if (global.field_active) {
    if (global.tick < global.loop_tick) {
      global.tick++;
      global.logo.SetImage(global.still[Math.Int(global.tick / ${50 / FPS}) + 1]);
    }
    global.blink_tick++;
    blink = global.blink_tick - Math.Int(global.blink_tick / 50) * 50;
    if (blink < 30) global.cursor_sprite.SetOpacity(1);
    else global.cursor_sprite.SetOpacity(0);
    if (Plymouth.GetCapslockState) {
      caps = 0;
      if (Plymouth.GetCapslockState()) caps = 1;
      if (caps != global.caps_on) show_status(caps);
    }
    return;
  }
  global.tick++;
  if (global.shutdown) {
    f = Math.Int(global.tick / ${50 / FPS}) + 1;
    if (f > global.reverse_count) f = global.reverse_count;
    global.logo.SetImage(global.reverse[f]);
    return;
  }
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

# The field, dots and cursor are images, so they show even if text can't be drawn.
field_img = Image("field.png");
dot_img = Image("dot.png");
cursor_img = Image("cursor.png");
field_x = Window.GetX() + Window.GetWidth() / 2 - field_img.GetWidth() / 2;
field_y = global.logo_bottom + 64;
field_mid = field_y + field_img.GetHeight() / 2;
dot_step = dot_img.GetWidth() * 1.8;
max_dots = Math.Int((field_img.GetWidth() - field_img.GetHeight() * 2) / dot_step);

prompt_sprite = Sprite();
field_sprite = Sprite(field_img);
field_sprite.SetX(field_x);
field_sprite.SetY(field_y);
field_sprite.SetOpacity(0);
entry_sprite = Sprite();
cursor_sprite = Sprite(cursor_img);
cursor_sprite.SetY(field_mid - cursor_img.GetHeight() / 2);
cursor_sprite.SetOpacity(0);
message_sprite = Sprite();
dots_shown = 0;
field_active = 0;

fun show_prompt(prompt, fallback) {
  if (prompt == "") prompt = fallback;
  center_text(global.prompt_sprite, Image.Text(prompt, 0.8, 0.8, 0.8), global.field_y - 30);
  global.field_sprite.SetOpacity(1);
  if (!global.field_active) {
    show_status(0);
    if (global.tick >= global.loop_tick) global.logo.SetImage(global.paused_img);
    global.blink_tick = 0;
  }
  global.field_active = 1;
}

fun show_dots(n) {
  if (n > global.max_dots) n = global.max_dots;
  x = Window.GetX() + Window.GetWidth() / 2 - (n * global.dot_step) / 2;
  for (i = 0; i < n; i++) {
    if (!global.dots[i]) global.dots[i] = Sprite(global.dot_img);
    global.dots[i].SetX(x + i * global.dot_step + (global.dot_step - global.dot_img.GetWidth()) / 2);
    global.dots[i].SetY(global.field_mid - global.dot_img.GetHeight() / 2);
    global.dots[i].SetOpacity(1);
  }
  for (i = n; i < global.dots_shown; i++) global.dots[i].SetOpacity(0);
  global.dots_shown = n;
  return x + n * global.dot_step;
}

# Status row under the field: keyboard layout (written by the install step) and a Caps Lock warning.
keymap = "";  # set at install time from /etc/default/keyboard, see README
keyboard_img = Image("keyboard.png");
capslock_img = Image("capslock.png");
status_y = field_y + field_img.GetHeight() + 14;
status_gap = 6;
kbd_icon = Sprite(keyboard_img);
kbd_text = Sprite();
caps_icon = Sprite(capslock_img);
caps_text = Sprite();
kbd_icon.SetOpacity(0);
caps_icon.SetOpacity(0);
kbd_label = 0;
if (keymap != "") kbd_label = Image.Text(keymap, 0.6, 0.6, 0.6);
caps_label = Image.Text("Caps Lock is on", 0.957, 0.827, 0.369);
caps_on = 0;

fun place(sprite, img, x) {
  sprite.SetImage(img);
  sprite.SetX(x);
  sprite.SetY(global.status_y + 10 - img.GetHeight() / 2);
  sprite.SetOpacity(1);
  return x + img.GetWidth();
}

fun status_width(img) {
  if (img) return img.GetWidth() + global.status_gap;
  return 0;
}

fun show_status(caps) {
  global.caps_on = caps;
  w = 0;
  if (global.keymap != "") w = w + global.keyboard_img.GetWidth() + status_width(global.kbd_label);
  if (caps) {
    if (w > 0) w = w + 24;
    w = w + global.capslock_img.GetWidth() + status_width(global.caps_label);
  }
  x = Window.GetX() + Window.GetWidth() / 2 - w / 2;
  global.kbd_icon.SetOpacity(0);
  global.kbd_text.SetOpacity(0);
  global.caps_icon.SetOpacity(0);
  global.caps_text.SetOpacity(0);
  if (global.keymap != "") {
    x = place(global.kbd_icon, global.keyboard_img, x);
    if (global.kbd_label) x = place(global.kbd_text, global.kbd_label, x + global.status_gap);
    x = x + 24;
  }
  if (caps) {
    x = place(global.caps_icon, global.capslock_img, x);
    if (global.caps_label) place(global.caps_text, global.caps_label, x + global.status_gap);
  }
}

fun hide_status() {
  global.kbd_icon.SetOpacity(0);
  global.kbd_text.SetOpacity(0);
  global.caps_icon.SetOpacity(0);
  global.caps_text.SetOpacity(0);
  global.caps_on = 0;
}

fun display_password_callback(prompt, bullets) {
  show_prompt(prompt, "Enter the password to unlock the disk");
  global.entry_sprite.SetOpacity(0);
  end_x = show_dots(bullets);
  if (bullets == 0) end_x = Window.GetX() + Window.GetWidth() / 2;
  global.cursor_sprite.SetX(end_x + 2);
}
Plymouth.SetDisplayPasswordFunction(display_password_callback);

fun display_question_callback(prompt, entry) {
  show_prompt(prompt, "");
  show_dots(0);
  img = Image.Text(entry, 0.506, 0.957, 0.6);
  global.entry_sprite.SetImage(img);
  global.entry_sprite.SetX(Window.GetX() + Window.GetWidth() / 2 - img.GetWidth() / 2);
  global.entry_sprite.SetY(global.field_mid - img.GetHeight() / 2);
  global.entry_sprite.SetOpacity(1);
  global.cursor_sprite.SetX(Window.GetX() + Window.GetWidth() / 2 + img.GetWidth() / 2 + 3);
}
Plymouth.SetDisplayQuestionFunction(display_question_callback);

fun display_normal_callback() {
  # Resume at the start of the loop (bar on the left); an unfinished intro continues where it was.
  if (global.field_active && !global.shutdown && global.tick > global.loop_tick) global.tick = global.loop_tick;
  global.field_active = 0;
  global.prompt_sprite.SetOpacity(0);
  global.field_sprite.SetOpacity(0);
  global.entry_sprite.SetOpacity(0);
  global.cursor_sprite.SetOpacity(0);
  show_dots(0);
  hide_status();
}
Plymouth.SetDisplayNormalFunction(display_normal_callback);

fun message_callback(text) {
  center_text(global.message_sprite, Image.Text(text, 0.6, 0.6, 0.6), Window.GetY() + Window.GetHeight() - 60);
}
Plymouth.SetMessageFunction(message_callback);
`);

console.log(`${frames} frames ${width}x${height} @ ${FPS} fps, loop from frame ${loopStart} -> ${out}`);
