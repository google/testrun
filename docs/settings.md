<img width="200" alt="Testrun logo" src="https://user-images.githubusercontent.com/7399056/221927867-4190a4e8-a571-4e40-9c2b-65780ad9264c.png">

# Settings

The **Settings** page lets you configure Testrun directly from the web UI without manually editing configuration files. It has two tabs:

- **General**: Configure network ports, global log level, monitoring time, per-module log levels and timeouts (**Test Modules Configuration**), and Google Analytics preferences.
- **Certificates**: Upload and manage root and intermediate CA certificates used for TLS testing.

## Contents

- [Open Settings](#open-settings)
  - [Changing settings during an active test run](#changing-settings-during-an-active-test-run)
- [General settings](#general-settings)
  - [Ports mode](#ports-mode)
  - [Device port and Internet port](#device-port-and-internet-port)
  - [Log level](#log-level)
  - [Monitoring Time](#monitoring-time)
  - [Test Modules Configuration](#test-modules-configuration)
  - [Google analytics](#google-analytics)
  - [Save your changes](#save-your-changes)
  - [When changes take effect](#when-changes-take-effect)
- [How settings are stored in `system.json`](#how-settings-are-stored-in-systemjson)
- [Certificates](#certificates)
  - [Upload a CA certificate](#upload-a-ca-certificate)
  - [Certificate requirements](#certificate-requirements)
  - [Delete a certificate](#delete-a-certificate)
- [Troubleshooting](#troubleshooting)

---

## Open Settings

1. Open Testrun in your browser at [http://localhost:8080](http://localhost:8080/).
2. Select the **Settings** icon (sliders) in the top-right toolbar.

The **General** tab opens by default. Select **Certificates** below the **Settings** heading to switch to certificate management.

> **Note:** On first launch, if no **Device port** is configured yet, opening Testrun redirects you to **Settings** automatically.

### Changing settings during an active test run

While a test run is active (`Starting`, `Validating Network`, `Waiting for Device`, `Monitoring`, or `In Progress`), Testrun locks the **General** configuration fields—including **Test Modules Configuration** and its reset buttons—and disables the **Save** button. A banner at the top of the tab displays:

> *To change settings, you need to stop testing.*

Select **Go to Testing tab** in the banner to stop the active run, or wait for it to finish before editing settings.

![General settings locked while a test run is in progress](/docs/ui/settings-disabled-during-test.png)

---

## General settings

The **General** tab displays your system configuration from top to bottom. Changes made on this tab are not applied until you select **Save** at the bottom-right corner.

![General settings tab overview](/docs/ui/settings-general-overview.png)

### Ports mode

**Ports mode** is a read-only field showing how Testrun was started:

- **Two ports** (default): Uses two separate Ethernet interfaces—one for the device under test and one for the internet connection.
- **Single port**: Displayed when Testrun is started with `sudo testrun --single-intf`. Only the **Device port** is used, and the **Internet port** dropdown is disabled with the message *"Internet port is disabled because you selected single port mode"*.

> **Note:** In **Single port** mode, tests that require an internet connection (such as TLS client and DNS tests) will produce a non-compliant result.

### Device port and Internet port

Select the Ethernet interfaces Testrun uses for testing:

- **Device port**: The port connected to the IoT device under test. Always required.
- **Internet port**: The port connected to your internet source. Required in **Two ports** mode; disabled in **Single port** mode.

Each dropdown lists detected Ethernet interfaces whose names begin with `en` or `eth`, showing the interface name and its MAC address.

- **Different interfaces required:** In **Two ports** mode, **Device port** and **Internet port** must be set to different interfaces. If you select the same interface for both and click **Save**, Testrun displays *"Both interfaces must have different values"* and does not save.
- **Refreshing the port list:** Testrun updates the list automatically when network adapters are connected or removed. If an adapter is missing, select **Refresh** next to the port dropdown (or next to the *"Warning! No ports detected."* banner when no Ethernet ports are found).
- **Disconnected saved port:** If a previously saved interface is no longer detected, an error banner appears at the top of the page prompting you to choose a valid port in **System settings**.

> **Tip:** Selecting **Refresh** reloads both the detected network interfaces and the saved system configuration, so any unsaved edits on the **General** tab are replaced with their last saved values.

### Log level

The top-level **Log level** dropdown sets the logging verbosity for Testrun's core application (default: `INFO`).

| Level | Description |
| :--- | :--- |
| `DEBUG` | Every event will be logged |
| `INFO` | Normal events and issues (default) |
| `WARNING` | Warnings, errors, critical issues |
| `ERROR` | Errors and critical problems |
| `CRITICAL` | Critical problems |

> **Note:** Changing this global **Log level** does not change the log level inside individual test module containers. To adjust logging for a specific test module, use [Test Modules Configuration](#test-modules-configuration).

### Monitoring Time

**Monitoring Time** sets how long (in seconds) Testrun observes the device's network traffic before starting automated tests.

Available options (in seconds):

- `30` — *Extremely fast device*
- `60`, `120`, `240`
- `300` — *Optimal* (default in `local/system.json.example`)
- `360`, `420`, `480`, `560`
- `600` — *Very slow device*

If `monitor_period` is missing from `local/system.json` or set to a value outside this list, the UI displays `300`. (If `local/system.json` does not exist at all, Testrun starts with a backend fallback of `30` seconds.)

### Test Modules Configuration

The **Test Modules Configuration** section (marked with a **New** badge, located between **Monitoring Time** and **Google analytics**) lets you set an independent **Log level** and **Timeout** for each test module. Saved values replace the corresponding entries under `test_modules` in `local/system.json`.

#### Supported modules and default values

| Module | Description | Default log level | Min timeout (sec) | Default timeout (sec) | Max timeout (sec) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `connection` | Layer 2/3 connectivity, DHCP and IP addressing | `INFO` | 500 | 1800 | 2400 |
| `dns` | DNS server usage and name resolution | `INFO` | 10 | 30 | 180 |
| `ntp` | Network time synchronization | `INFO` | 20 | 90 | 180 |
| `protocol` | BACnet and Modbus protocol support | `INFO` | 30 | 300 | 600 |
| `services` | Open ports and running network services | `INFO` | 200 | 1200 | 1800 |
| `tls` | TLS versions and certificate validation | `INFO` | 100 | 540 | 900 |

Hover over or focus the **?** icon next to the **Log level** or **Timeout** column header to view a brief description of that column.

#### Change a module's log level

1. Find the module row in the **Test Modules Configuration** table.
2. Open the **Log level** dropdown for that module.
3. Select `DEBUG`, `INFO`, `WARNING`, `ERROR`, or `CRITICAL`. Each option shows the same supporting description listed in [Log level](#log-level).
4. Select **Save** at the bottom of the page when you are finished.

![Test Modules Configuration log level dropdown](/docs/ui/settings-test-modules-log-level.png)

#### Change a module's timeout

The **Timeout** value sets the maximum time (in seconds) a test module may run. If a module exceeds its timeout, Testrun stops the module container and marks its tests as **Error** with the message *"Module timeout exceeded. Try increasing the timeout value."*

1. Find the module row in the **Test Modules Configuration** table.
2. Open the **Timeout** dropdown for that module.
3. Select a preset duration in seconds.
4. Select **Save** at the bottom of the page when you are finished.

Preset options increase in **10-second steps below 100 seconds** and **100-second steps from 100 seconds upward**, and always include the module's exact minimum, default, and maximum values. Those boundary options are labeled **Min**, **Default**, and **Max** in the dropdown (for example, `dns` includes `10`–`100` in 10-second steps plus `180`, and `tls` includes `540` between `500` and `600`).

![Test Modules Configuration timeout dropdown showing Min and Default labels](/docs/ui/settings-test-modules-timeout.png)

> **Custom and invalid values in `system.json`:** If `local/system.json` already contains a custom positive numeric timeout that is not in the preset list (including a value outside the UI's **Min**–**Max** range), the UI preserves it and includes it in the dropdown in sorted order. Invalid saved values—such as `0`, negative timeouts, or unrecognized log levels—fall back to the module's built-in default in the UI.

#### Unsaved changes and saved overrides

- **Unsaved changes:** When a module's **Log level** or **Timeout** differs from its currently saved value, the row shows a highlight bar on the left and an **Edited** label on the right.
- **Saved non-default values:** A module with a saved override that matches `local/system.json` does **not** show **Edited**, because there are no unsaved changes. However, the reset icon next to each non-default field remains enabled so you can see which fields differ from their built-in defaults.

In the example below, `connection` and `tls` have unsaved edits (**Edited** is shown), while `dns` has previously saved non-default values (`WARNING` and `180` sec, so its reset icons are enabled without **Edited**).

![Test Modules Configuration showing unsaved Edited rows and a saved override](/docs/ui/settings-test-modules-edited.png)

#### Reset module settings to defaults

- **Reset a single field:** Select the reset icon (circular arrow) immediately to the right of a module's **Log level** or **Timeout** dropdown. The button is enabled only when that field differs from its built-in default.
- **Reset all modules:** Select **Reset to defaults** below the **Test Modules Configuration** description. This resets every module's **Log level** to `INFO` and every module's **Timeout** to its built-in default. The button is enabled whenever at least one module has a non-default value. Hover over or focus the adjacent info (**i**) icon to review what it resets.

Keep the following behavior in mind when resetting:

- Resetting updates the form immediately without a confirmation dialog.
- **Reset to defaults** only resets the six test modules in this section. It does not change the global **Log level** or **Monitoring Time**, and it always resets module log levels to `INFO` (not to the global **Log level** selection).
- Resetting does **not** save automatically. If you reset a previously saved override, that row displays **Edited** until you select **Save**. To discard an unsaved reset, reload the page or select **Refresh** instead of saving.

### Google analytics

Testrun uses Google Analytics to understand how the application is used.

- Select **Opt out from Google Analytics** to disable analytics collection, or clear the checkbox to enable it.
- Select **Save** to apply the change.
- Select the **Google Terms of Service** link (opens in a new tab) to review Google's terms.

> **Note:** Your analytics preference is stored in your browser's local storage rather than in `local/system.json`, so it applies only to the browser where you set it.

### Save your changes

1. Review your changes on the **General** tab.
2. Select **Save** in the bottom-right corner. The button stays disabled until you change at least one setting (and while a test run is active or a duplicate-port error is shown).
3. Wait for the **"General settings saved."** notification at the bottom of the screen. It closes automatically after 5 seconds, or you can select **OK** to dismiss it. Any **Edited** labels in **Test Modules Configuration** clear once saved.

![Confirmation notification after saving General settings](/docs/ui/settings-saved-snackbar.png)

> **Note:** The **Settings** page does not prompt you about unsaved changes if you switch tabs or navigate away. Always select **Save** before leaving the page.

### When changes take effect

- **Global Log level:** Applied to Testrun's core loggers immediately when you save.
- **Device port, Internet port, and Monitoring Time:** Saved to `local/system.json` immediately and used on the next test run.
- **Test Modules Configuration (`log_level` and `timeout`):** Saved to `local/system.json` immediately. Because Testrun currently reads each module's `log_level` and `timeout` when loading test modules at startup, **restart Testrun** after saving so the updated module values take effect in subsequent test runs.

---

## How settings are stored in `system.json`

General settings (except Google Analytics consent) are persisted to `local/system.json` inside your Testrun installation directory (`/usr/local/testrun/local/system.json` by default).

When you save **Test Modules Configuration**:

- **Only overrides are written:** Only `log_level` and `timeout` values that differ from a module's built-in default are saved under `test_modules`. Modules and fields left at their defaults are omitted.
- **Clearing saved overrides:** If you reset all previously saved module overrides back to their defaults and select **Save**, Testrun writes `"test_modules": {}` (assuming no other module entries remain) to clear the old overrides. If `test_modules` was not present before and all modules remain at their defaults, the key is not added.
- **Other settings are preserved:** Other top-level keys in `local/system.json` (such as `startup_timeout`, `allow_disconnect`, `max_device_reports`, and `org_name`), any extra keys inside a module object, and entries for modules not shown in the UI (such as `baseline`) are kept intact.

Example `local/system.json` with `connection` set to `DEBUG`, `dns` set to `WARNING` with a `180`-second timeout, and `tls` set to a `900`-second timeout:

```json
{
  "network": {
    "device_intf": "enp3s0",
    "internet_intf": "enp4s0"
  },
  "log_level": "INFO",
  "startup_timeout": 60,
  "monitor_period": 300,
  "allow_disconnect": false,
  "max_device_reports": 0,
  "org_name": "",
  "single_intf": false,
  "test_modules": {
    "connection": {
      "log_level": "DEBUG"
    },
    "dns": {
      "log_level": "WARNING",
      "timeout": 180
    },
    "tls": {
      "timeout": 900
    }
  }
}
```

If you need a custom timeout value that is not listed in the UI dropdowns, you can still edit `local/system.json` directly. See [Additional Configuration Options](/docs/additional_config.md) for manual instructions.

---

## Certificates

Use the **Certificates** tab to manage the local root and intermediate CA certificates required for TLS server testing. Uploaded files are stored in `local/root_certs/` inside the Testrun installation directory.

![Certificates tab showing uploaded root and intermediate CA certificates](/docs/ui/settings-certificates.png)

The table displays the following columns for each uploaded certificate:

- **Certificate Name**: The certificate's subject Common Name (CN).
- **Organisation**: The issuer's Organization Name (O).
- **Expires**: The certificate expiration date.
- **Status**: `Valid` or `Expired`.
- **Type**: `Root` (self-issued, where issuer matches subject) or `Intermediate`.

### Upload a CA certificate

1. Open **Settings** and select the **Certificates** tab.
2. Select **Browse Files to Add CA certificate**.
3. Choose a root or intermediate CA certificate file from your computer.

The certificate is validated and uploaded immediately—there is no separate **Save** button. A notification confirms when the certificate is added, or lists the validation errors if the file is rejected.

### Certificate requirements

- **Format:** PEM-encoded X.509 certificate with extension `.cert`, `.crt`, `.pem`, or `.cer`.
- **File size:** Maximum **4 KB** (4,000 bytes).
- **File name:**
  - Maximum **24 characters** (including the file extension).
  - Letters, numbers, spaces, and the symbols `-`, `_`, and `.` only.
  - Must not start with `.` or contain path separators.
  - Must not match the file name of an already uploaded certificate.
- **Required certificate fields:** Must contain a subject **Common Name (CN)** (unique among uploaded certificates) and an issuer **Organization Name (O)**.

### Delete a certificate

1. On the **Certificates** tab, select the delete (trash) icon in the row of the certificate you want to remove.
2. In the **Delete certificate?** dialog, select **Confirm** to delete it, or **Cancel** to keep it.

---

## Troubleshooting

| Issue | What to do |
| :--- | :--- |
| Settings fields are disabled and a banner says *"To change settings, you need to stop testing."* | Select **Go to Testing tab** and stop the active test run, or wait for it to complete. |
| **Save** is disabled while Testrun is idle | Make at least one change on the **General** tab. If you saw a duplicate-port error, select a different interface for **Device port** or **Internet port**. |
| *"Both interfaces must have different values"* | Choose two distinct Ethernet interfaces in **Two ports** mode, or restart Testrun with `sudo testrun --single-intf` if you only have one Ethernet port. |
| *"Warning! No ports detected."* or an adapter is missing | Check that the Ethernet or USB-Ethernet adapter is connected (only `en*` and `eth*` interfaces are listed), then select **Refresh**. |
| *"Module timeout exceeded. Try increasing the timeout value."* | Increase that module's **Timeout** under **Test Modules Configuration**, select **Save**, and restart Testrun. If you need a value above the UI's **Max**, set it in `local/system.json` (see [Additional Configuration Options](/docs/additional_config.md)). |
| Updated module log level or timeout is not taking effect | Confirm you selected **Save** (no **Edited** label remains on the row), then restart Testrun so the updated values are loaded from `local/system.json`. |
| Module `DEBUG` logs do not appear after setting global **Log level** to `DEBUG` | Set the **Log level** to `DEBUG` for that specific module in **Test Modules Configuration**, select **Save**, and restart Testrun. |
