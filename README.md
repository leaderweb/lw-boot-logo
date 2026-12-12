# Leader Web boot animation

The **official** Leader Web Sàrl boot splash for Linux (Plymouth).

![Preview](previews/leaderweb-intro.gif)

A small green line slides back and forth under the logo after the first animation finish, so you can see the computer is still working on a slow boot.

On encrypted disks, the animation pauses on the finished logo while the password field appears. Questions and boot messages also appear under the logo.

On shutdown and reboot, the intro plays in reverse. Then a small green dot grows and stays until the computer turns off.

The ready-to-install theme is already exported in `theme/`, so installing it needs no additional tools.

## Install

```sh
sudo rm -rf /usr/share/plymouth/themes/leaderweb-intro  # if already installed
sudo cp -r theme /usr/share/plymouth/themes/leaderweb-intro
(. /etc/default/keyboard; sudo sed -i "s|^keymap = \"\";|keymap = \"$XKBLAYOUT${XKBVARIANT:+ ($XKBVARIANT)}\";|" /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.script)
sudo update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.plymouth 100
sudo update-alternatives --set default.plymouth /usr/share/plymouth/themes/leaderweb-intro/leaderweb-intro.plymouth
sudo update-initramfs -u
```

The third line writes this computer's keyboard layout (from `/etc/default/keyboard`, the same file the boot image uses) into the theme. Skip it to hide the layout.

Run the same commands to update the theme or after changing the keyboard layout.

## Test

It won't show from inside GNOME. Switch to a console (Ctrl+Alt+F3), log in, and run:

```sh
sudo plymouthd; sudo plymouth --show-splash; sleep 8; sudo plymouth --quit
```

To test the password field, run this instead (type anything and press Enter):

```sh
sudo plymouthd; sudo plymouth --show-splash; sudo plymouth ask-for-password --prompt "Please unlock disk"; sudo plymouth --quit
```

To test the shutdown animation:

```sh
sudo plymouthd --mode=shutdown; sudo plymouth --show-splash; sleep 4; sudo plymouth --quit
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

## Windows

Install it with [HackBGRT](https://github.com/Metabolix/HackBGRT):

1. On a BitLocker device, suspend BitLocker first, or the changed boot chain asks for the recovery key: `Suspend-BitLocker -MountPoint C: -RebootCount 2` in an admin PowerShell.
2. Download the latest [HackBGRT](https://github.com/Metabolix/HackBGRT) release and extract it.
3. Replace its `splash.bmp` with `windows/splash.bmp`.
4. Run `setup.exe` as administrator and choose to install.
5. To configure Secure Boot with HackBGRT, follow [this procedure](https://github.com/Metabolix/HackBGRT/blob/main/shim.md).

Some motherboards (ASUS, Gigabyte, MSI, …) can flash a custom boot logo with their own tool. That needs no HackBGRT and works with Secure Boot on.
