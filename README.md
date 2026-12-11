# Leader Web boot animation

The **official** Leader Web Sàrl boot splash for Linux (Plymouth).

![Preview](previews/leaderweb-intro.gif)

A small green line slides back and forth under the logo after the first animation finish, so you can see the computer is still working on a slow boot.

The theme also shows the disk-encryption password prompt, questions and boot messages under the logo.

The ready-to-install theme is already exported in `theme/`, so installing it needs no additional tools.

## Install

```sh
sudo rm -rf /usr/share/plymouth/themes/leaderweb-intro  # if already installed
sudo cp -r theme /usr/share/plymouth/themes/leaderweb-intro
sudo update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.plymouth 100
sudo update-alternatives --set default.plymouth /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.plymouth
sudo update-initramfs -u
```

Run the same commands to update the theme.

## Test

It won't show from inside GNOME. Switch to a console (Ctrl+Alt+F3), log in, and run:

```sh
sudo plymouthd; sudo plymouth --show-splash; sleep 8; sudo plymouth --quit
```

Ctrl+Alt+F2 brings you back to GNOME.

## Uninstall (completely)

```sh
sudo update-alternatives --remove default.plymouth /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.plymouth
sudo rm -rf /usr/share/plymouth/themes/leaderweb-intro
sudo update-initramfs -u
```

## Edit and export

The animation lives in `intro.html`. After changing it, export it to `theme/` and reinstall:

```sh
npm install
npx playwright-core install --only-shell chromium
npm run export          # 500 px wide, or: npm run export -- 700
```

The theme takes about 2.4 MB, which adds about 2.4 MB to the boot image (initramfs). A smaller width makes it smaller.
