# Devices

A device is an installation: the app on one television or phone, or one browser. It makes a random number for itself (`X-Install`) when it first needs one. The number says nothing about the hardware, is no advertising id, and is new after the app's data is deleted or the app is installed again.

| Kept | From |
| --- | --- |
| a one-way code of the number, made with the server's secret | `X-Install` |
| kind, such as `android-tv` | `X-Device`; for a browser that does not say it, from its own name |
| name, such as "Sony BRAVIA" or "Chrome on Windows" | `device.name`, or the browser's name. The customer can change it, and then it stays |
| system and app version | `device.os`, `X-App-Version` |
| first and last seen | the sign-in, and then at most every five minutes |

Not kept: network address, place, serial number, other apps.

## What customers can do

`GET /account/devices` lists them; `current` marks the one that asks. They can give a name, take one off, sign out everywhere, or everywhere else. Each sees and changes only their own: somebody else's device is "not found".

**Taking one off** ends its sessions at once and hides it. Its next request is refused; the app then asks for a new sign-in. The installation is not blocked: with a new code or Google it can sign in again, and the customer gets a mail as for a new device. To keep somebody out who can read the customer's mail, the mailbox has to be made safe first.

**The team** can take one off too, or sign a customer out everywhere (dashboard, Customers), always with a reason. It is in the activity log and in the customer's own history; the device's name is not in the log.

**A new device** is told by mail, with its kind and the time. Names that a device gives itself are not in the mail.

**Offline.** A device that was taken off keeps what it has on it until it is online again. What it may still open until then: [OFFLINE_ACCESS.md](OFFLINE_ACCESS.md).

There is no limit to the number of devices in the free plan.
