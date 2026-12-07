# Testrun Codebase Map

Detailed reference guide to the `google/testrun` repository layout, runtime architecture, test modules, UI/API surface, virtual test targets, and developer/testing workflows.

## Directory Layout

- `bin/`: CLI launcher (`bin/testrun`) that verifies root execution, resets `runtime/`, and runs `TestRunner` inside `venv`.
- `cmd/`: Host dependency setup (`prepare`), installation (`install`), Docker image builds (`build`, `build_ui`), cleanup (`prune`), requirement pinning (`update_requirements`), and `.deb` packaging (`package`).
- `docs/`: End-user setup (`get_started.md`, `virtual_machine.md`), compliance rules (`test/compliant.md`, `test/statuses.md`), network architecture (`network/`), risk profiles (`risk_profiles.md`), and developer guidelines (`dev/README.md`).
- `framework/`: Host-side Python application (`python/src/` across `core`, `api`, `net_orc`, `test_orc`, `common`) and `requirements.txt`.
- `local/`: Local runtime config template (`system.json.example`), device configs (`devices/`), uploaded root certs (`root_certs/`), risk profiles (`risk_profiles/`), and archived reports (`reports/`).
- `make/`: Debian package metadata (`make/DEBIAN/control`, `prerm`, `postrm`) and staging tree populated by `cmd/package`.
- `modules/`: Containerized components—network services (`network/`), test modules (`test/`), network validator (`devices/faux-dev/`), MQTT/WebSocket broker (`ws/`), and Angular UI (`ui/`).
- `resources/`: Device questionnaire schema (`devices/device_profile.json`), device config template, risk schema (`risk_assessment.json`), HTML/CSS report templates (`report/`), and test packs (`test_packs/{pilot,qualification}/`).
- `test_vm/`: Vagrant/libvirt VM definition (`Vagrantfile`), Ansible provisioning playbooks (`provision-*.yml`), TLS cert scripts, and mock HTTP/Modbus servers.
- `testing/`: Unit test runners and suites (`unit/`), API tests (`api/`), network baseline tests (`baseline/`), end-to-end container matrix (`tests/`), CI device containers (`docker/`), and pylint script (`pylint/test_pylint`).

## Core Architecture & Key Flows

### Startup & Session Management

- `bin/testrun` activates `venv`, sets `PYTHONPATH=framework/python/src`, and runs `framework/python/src/core/test_runner.py` (`TestRunner`), which parses CLI flags (`--config-file`, `--validate`, `--net-only`, `--single-intf`, `--no-ui`, `--target`, `--firmware`) and instantiates `Testrun` (`framework/python/src/core/testrun.py`).
- `Testrun` creates `TestrunSession` (`framework/python/src/core/session.py`), `NetworkOrchestrator`, and `TestOrchestrator`, loads devices from `local/devices/`, starts the `testrun/ws` Mosquitto container (MQTT `1883`, WebSockets `9001`), and initializes `common.mqtt.MQTT`.
- With `--no-ui` or `--net-only`, `Testrun` validates interface config and starts testing immediately; in UI mode, it launches `testrun/ui` (`8080`) and starts the FastAPI/Uvicorn `Api` (`127.0.0.1:8000`) with `PeriodicTasks` (`core/tasks.py`) polling network adapters and internet connectivity over MQTT.
- `TestrunSession` is decorated with `@apply_session_tracker` to automatically publish state updates to MQTT topic `status` whenever session state mutates.
- Shared framework models and helpers under `framework/python/src/common/`: `models.py` (`Device`, `DeviceWithReport`, `Host` metadata/geolocation), `statuses.py` (`TestrunStatus`, `TestrunResult`, `TestResult`), `util.py` (`run_command`, `interface_exists`, `get_host_user`, `diff_dicts`), `logger.py` (reads `local/system.json` `log_level`), and `docker_util.py` (`create_private_net`).

### Virtual Network, Services & Discovery (`net_orc`)

- `core/docker/docker_module.py` (`Module`) parses each `conf/module_config.json`, manages `testrun/<dir>` images and `tr-ct-<dir>` containers; `core/docker/network_docker_module.py` (`NetworkModule`, `NetworkModuleNetConfig`) configures bind mounts, `none` vs. `host` networking, and `ip_index`-based addressing on `NetworkConfig` (`10.10.10.0/24`, `fd10:77be:4186::/64`).
- `NetworkOrchestrator` (`net_orc/network_orchestrator.py`) uses `OVSControl` (`net_orc/ovs_control.py`) and `IPControl` (`net_orc/ip_control.py`) to build Open vSwitch bridges `tr-d` (device plane) and `tr-c` (internet plane), apply EAPOL flood and DHCP-server OVS flows, and start enabled `modules/network/*` containers:
  - `gateway` (`enable_wan: true`): IPv4 NAT (`iptables` MASQUERADE) and IPv6 forwarding between `tr-d` and `tr-c`.
  - `dhcp-1` / `dhcp-2`: `isc-dhcp` failover pair + `radvd` IPv6 SLAAC, each exposing `NetworkModule` gRPC (`NetworkService` on port `5001`) for lease queries, reserved leases, and failover toggling.
  - `dns` (`dnsmasq`), `ntp` (`NTPServer` / `chronyd`), `host` (`network.host: true` with `HostNetworkModule` gRPC `NetworkService` on `5001` for host NIC status/stats/up-down), and disabled-by-default `radius` (802.1X `Authenticator` via `chewie`).
- With `--validate`, `NetworkValidator` (`net_orc/network_validator.py`) runs `modules/devices/faux-dev/` (`FauxDevice` in `run.py` -> `DHCPValidator`, `DNSValidator`, `GatewayValidator`, `NTPValidator`) against `tr-d` before testing begins.
- `Listener` (`net_orc/listener.py`) runs a Scapy `AsyncSniffer` on the device interface (ignoring `9a:02:57:1e:8f` container MACs) and dispatches `NetworkEvent.DEVICE_DISCOVERED` and `NetworkEvent.DHCP_LEASE_ACK`. `NetworkOrchestrator` captures `startup.pcap` until IP assignment, captures `monitor.pcap` plus pre/post `ethtool`/`ifconfig` stats during `monitor_period`, and fires `NetworkEvent.DEVICE_STABLE`.

### Test Execution, Reporting & Verdicts (`test_orc` & `common`)

- On `DEVICE_STABLE`, `Testrun._device_stable()` performs OS fingerprinting (`_os_discover` via `nmap`/SSH), marks `TestrunSession` `In Progress`, and invokes `TestOrchestrator.run_test_modules()` (`test_orc/test_orchestrator.py`).
- `TestOrchestrator` uses `core/docker/test_docker_module.py` (`TestModule`), `test_orc/test_case.py` (`TestCase`), `test_orc/test_pack.py` (`TestPack`), and `test_orc/module.py` / `runner.py` to execute enabled `modules/test/*` containers sequentially (forcing `protocol` first and `services` before `conn`). Each container attaches to `tr-d` (`veth0`, `ip_index=9`) via `attach_test_module_to_network()`.
- Inside each test container, `TestModule.run_tests()` (`modules/test/base/python/src/test_module.py`) filters tests against the device's active `TestPack` and dispatches each test ID `a.b` to `self._a_b()`, outputting JSON results and HTML snippets under `runtime/test/<mac>/`.
- `TestOrchestrator._generate_report()` compiles `report.json`, `report.html`, and `report.pdf` (`common/testreport.py` `TestReport` using Jinja2 + WeasyPrint) and copies the run directory and `testrun.log` to `local/reports/<mac>_<timestamp>/`.
- `TestPack.load_logic()` loads `resources/test_packs/{pilot,qualification}/test_pack.py` (`calculate_result()`, `calculate_status()`) to map per-test `TestResult` values (`Compliant`, `Non-Compliant`, `Error`, `Feature Not Detected`, `Informational`) into overall `TestrunResult` (`Compliant` / `Non-Compliant`) and `TestrunStatus` (`Complete` for qualification; `Proceed` / `Do Not Proceed` for pilot). `common/risk_profile.py` (`RiskProfile`) handles risk assessment scoring and PDF export.

## Test Modules

All modules live under `modules/test/`, define test cases, recommendations, and timeouts in `conf/module_config.json`, and subclass `TestModule`:

| Module | Purpose | Main Class, Helpers & Libraries |
| --- | --- | --- |
| `base` | Base Docker image, shared scripts, OUI tables, gRPC clients (`dhcp1`, `dhcp2`, `host`), base runner | `TestModule` in `modules/test/base/python/src/test_module.py` |
| `baseline` | Sample/baseline compliant, non-compliant, and skipped tests | `BaselineModule` in `modules/test/baseline/python/src/baseline_module.py` |
| `conn` | Link speed/duplex, ARP/DHCP snooping, DHCP failover/lease, SLAAC, IPv4/IPv6 ping | `ConnectionModule` in `modules/test/conn/python/src/connection_module.py`, `DHCPUtil` (`dhcp_util.py`), `PortStatsUtil` (`port_stats_util.py`), `scapy`, DHCP/Host gRPC clients |
| `dns` | DNS queries vs. DHCP-assigned DNS server, hostname resolution, mDNS checks | `DNSModule` in `modules/test/dns/python/src/dns_module.py` (`scapy`, Jinja2) |
| `ntp` | NTPv4 communication and allowlisted NTP pool server validation | `NTPModule` in `modules/test/ntp/python/src/ntp_module.py`, `ntp_white_list.py` (`scapy`, `pyshark`, `ntplib`, `aiohttp`) |
| `protocol` | Industrial/BMS protocol discovery & validation (BACnet, Modbus) | `ProtocolModule` in `modules/test/protocol/python/src/protocol_module.py`, `BACnet` (`protocol_bacnet.py`, `BAC0`, `bacpypes3`), `Modbus` (`protocol_modbus.py`, `pymodbus`) |
| `services` | Open TCP/UDP port scan and insecure service detection | `ServicesModule` in `modules/test/services/python/src/services_module.py` (`nmap`, `xmltodict`) |
| `tls` | TLS versions, ciphers, X.509 certificate chains, HTTP/HTTPS scan | `TLSModule` in `modules/test/tls/python/src/tls_module.py`, `TLSUtil` (`tls_util.py`, `scapy`, `cryptography`, `OpenSSL`), `HTTPScan` (`http_scan.py`, `nmap`, `requests`) |

## UI & API Map

### Frontend Architecture (`modules/ui/src/app/`)

- **Bootstrap & Transport (`modules/ui/src/main.ts`, `modules/ui/conf/nginx.conf`)**: Standalone `AppComponent` with hash routing (`useHash: true`), global NgRx `StoreModule`/`EffectsModule`, `MqttModule.forRoot` on WebSocket port `9001`, and Nginx proxying `/api/` to `127.0.0.1:8000`.
- **Global NgRx Store (`modules/ui/src/app/store/`)**:
  - `state.ts` (`AppState`): Holds `interfaces`, `systemConfig`, `devices` (`hasDevices`, `hasExpiredDevices`, `isAllDevicesOutdated`), `riskProfiles` (`hasRiskProfiles`), `status`, `systemStatus`, `isTestingComplete`, `hasConnectionSettings`, `isOpenAddDevice`, `isStopTestrun`, `isOpenWaitSnackBar`, `deviceInProgress`, `reports`, `testModules`, `adapters`, `internetConnection`, and `isOpenCreateProfile`.
  - `actions.ts`, `reducers.ts` (`appFeatureKey = 'app'`, `sharedReducer`/`rootReducer`), `selectors.ts`, and `effects.ts` (`AppEffects` for REST fetches, MQTT `getStatus()`/`getInternetConnection()` subscriptions, 60s waiting-for-device snackbar, and `MqttErrorDialogService` on connection loss).
- **Guards, Interceptors & Services**:
  - `guards/`: `CanActivateGuard` (routes `/` to `/settings` when `device_intf` is unset, else `/devices`) and `CanDeactivateGuard` (unsaved form prompt on `/devices` and `/risk-assessment`).
  - `interceptors/`: `ErrorInterceptor` (5s default / 60s stop-and-export HTTP timeouts + `NotificationService` error snackbars, suppressing `SYSTEM_START` connection failures), `LoadingInterceptor` (tracks in-flight requests excluding `SYSTEM_START` for `LoaderService`), and `ErrorHandlerInterceptor` (reloads on lazy chunk load errors).
  - `services/`: `TestRunService` (REST client), `TestRunMqttService` (`ngx-mqtt` topics), `NotificationService`, `FocusManagerService`, `TestrunDialogService`, `MqttErrorDialogService`, `LoaderService`, `LocalStorageService`.
- **Shared/Child Components (`modules/ui/src/app/components/`)**:
  - **Dialogs & Accessibility**: `EscapableDialogComponent` (`app-escapable-dialog`), `ComponentWithAnnouncement` (`component-with-announcement.ts`, `LiveAnnouncer` + `FocusManagerService` mixin), `SimpleDialogComponent` (`app-simple-dialog`), `BypassComponent` (`app-bypass`), `BypassContentComponent` (`app-bypass-content`), `BypassNavigationComponent` (`app-bypass-navigation`).
  - **Forms, Devices & Lists**: `DynamicFormComponent` (`app-dynamic-form`, renders `QuestionFormat[]` via `ControlContainer` + `ProfileValidators`), `DeviceItemComponent` (`app-device-item`), `DeviceTestsComponent` (`app-device-tests`, `test_modules` `FormArray` + ARIA sync), `ListLayoutComponent` (`app-list-layout`, search + sidenav + `LiveAnnouncer`), `ListItemComponent` (`app-list-item`, cursor tooltip + `MatMenu`), `StepperComponent` (`app-stepper`, extends `CdkStepper`), `EmptyMessageComponent` (`app-empty-message`), `EmptyPageComponent` (`app-empty-page`), `NoEntitySelectedComponent` (`app-no-entity-selected`), `ProgramTypeIconComponent` (`app-program-type-icon`).
  - **Reports & Modals**: `ReportActionComponent` (`app-report-action`), `DownloadReportComponent` (`app-download-report`), `DownloadReportPdfComponent` (`app-download-report-pdf`), `DownloadReportZipComponent` (`app-download-report-zip`), `DownloadZipModalComponent` (`app-download-zip-modal`, risk profile selection + ZIP download), `TestingCompleteComponent` (`app-testing-complete`, auto-opens `DownloadZipModalComponent`).
  - **Shell Widgets**: `VersionComponent` (`app-version`) + `ConsentDialogComponent` (`app-consent-dialog`), `ShutdownAppComponent` (`app-shutdown-app`), `WifiComponent` (`app-wifi`), `CalloutComponent` (`app-callout`), `HelpTipComponent` (`app-help-tip`), `SideButtonMenuComponent` (`app-side-button-menu`), `SnackBarComponent` (`app-snack-bar`), `SpinnerComponent` (`app-spinner`).
- **Pages & Feature Stores (`app-routing.module.ts`, `model/routes.ts`)**:
  - Shell: `AppComponent` + `AppStore` (`ComponentStore` in `app.store.ts`).
  - `/devices` (`pages/devices/`): `DevicesComponent`, `DevicesStore` (`ComponentStore`), `device-qualification-from` + `device.validators.ts`.
  - `/testing` (`pages/testrun/`): `TestrunComponent`, `TestrunStore` (`ComponentStore`), `testrun-initiate-form`, `testrun-status-card`, `testrun-table`, `download-options`, `test-result-dialog`, `timer`.
  - `/reports` (`pages/reports/`): `ReportsComponent`, `ReportsStore` (`ComponentStore`), `search`, `filter-dialog`, `filter-calendar-header`, `delete-report`, `reports-paginator-intl.ts`.
  - `/risk-assessment` (`pages/risk-assessment/`): `RiskAssessmentComponent`, `RiskAssessmentStore` (`ComponentStore`), `profile-form` (`profile.validators.ts`), `profile-item`, `success-dialog`.
  - `/settings` (`pages/settings/` `SettingsComponent` tabs): `/settings/general` (`pages/general-settings/` `GeneralSettingsComponent` + `GeneralSettingsStore` `ComponentStore` + `settings-dropdown` + `only-different-values.validator.ts`) and `/settings/certificates` (`pages/certificates/` `CertificatesComponent` + `CertificatesStore` using `@ngrx/signals` `signalStore` + `certificates-table`, `certificate-upload-button`, `certificate.validator.ts`).

### Backend REST & MQTT/WebSockets

- **REST API (`framework/python/src/api/api.py`, `Api`)**:
  - **System**: `/system/interfaces`, `/system/config` (`GET`/`POST`), `/system/start`, `/system/stop`, `/system/status`, `/system/shutdown`, `/system/version`, `/system/modules`, `/system/testpacks`, `/system/config/certs` (`GET`/`POST`/`DELETE`).
  - **Devices & Reports**: `/devices`, `/device` (`POST`/`DELETE`), `/device/edit`, `/devices/format`, `/reports`, `/report/{report_name}` (`GET`/`DELETE`), `/export/{report_name}` (`POST`).
  - **Risk Profiles**: `/profiles/format`, `/profiles`, `/profile/{profile_name}`.
- **WebSockets / MQTT (`modules/ws/conf/mosquitto.conf`, `framework/python/src/common/mqtt.py`)**: Mosquitto exposes MQTT (`1883`) and WebSockets (`9001`) for topics `status`, `info`, `events/adapter`, and `events/internet`.

## Where to Edit for Common Tasks

| Task | Primary File(s) | Related Test File(s) |
| --- | --- | --- |
| Add/modify a test module or case | `modules/test/<mod>/python/src/*.py`, `modules/test/<mod>/conf/module_config.json` | `testing/unit/<mod>/<mod>_module_test.py` |
| Change open-port or protocol checks | `modules/test/services/conf/module_config.json`, `modules/test/services/python/src/services_module.py`, `modules/test/protocol/python/src/protocol_{bacnet,modbus}.py` | `testing/unit/services/services_module_test.py`, `testing/unit/protocol/protocol_module_test.py` |
| Modify network services or validator | `modules/network/<svc>/{conf,bin,python}/`, `modules/devices/faux-dev/python/src/*.py`, `framework/python/src/net_orc/network_orchestrator.py` | `modules/network/dhcp-{1,2}/python/src/grpc_server/dhcp_config_test.py`, `testing/baseline/test_baseline.py` |
| Update test pack rules or verdicts | `resources/test_packs/{pilot,qualification}/config.json`, `resources/test_packs/{pilot,qualification}/test_pack.py` | `testing/unit/report/report_test.py`, `testing/tests/test_tests.py` |
| Add/modify REST API or session state | `framework/python/src/api/api.py`, `framework/python/src/core/session.py`, `framework/python/src/common/models.py` | `testing/api/test_api.py`, `testing/unit/framework/{session_test,models_test}.py` |
| Update report layout or risk profiles | `framework/python/src/common/{testreport,risk_profile}.py`, `resources/report/*`, `resources/risk_assessment.json` | `testing/unit/report/report_test.py`, `testing/unit/risk_profile/risk_profile_test.py` |
| Change UI pages, components, or store | `modules/ui/src/app/{pages,components,services,interceptors,guards,store}/` | `modules/ui/src/app/**/*.spec.ts`, `modules/ui/src/app/mocks/*.mock.ts` |
| Update Vagrant/Ansible test VMs | `test_vm/Vagrantfile`, `test_vm/provision-*.yml`, `test_vm/python/src/*.py` | — |
| Bump version or change `.deb` packaging | `make/DEBIAN/control`, `cmd/package`, `cmd/install` | `.github/workflows/package.yml` |
| Update user or developer docs | `README.md`, `docs/**/*.md`, `modules/test/*/README.md` | — |

## Key Config, Packaging & CI Files

- **Runtime & Schemas**: `local/system.json.example`, `resources/devices/device_profile.json`, `resources/devices/template/device_config.json`, `resources/risk_assessment.json`, `resources/test_packs/{pilot,qualification}/config.json`.
- **Dependencies & Scripts**: `framework/requirements.txt`, `modules/ui/package.json`, `cmd/{prepare,install,build,build_ui,package,prune,update_requirements}`.
- **Packaging & Containers**: `make/DEBIAN/{control,prerm,postrm}`, `modules/ui/ui.Dockerfile`, `modules/ws/ws.Dockerfile`, `modules/network/*/*.Dockerfile`, `modules/test/*/*.Dockerfile`, `modules/devices/faux-dev/faux-dev.Dockerfile`.
- **Virtual Test Targets (`test_vm/`)**: `test_vm/Vagrantfile` provisions `cloud-image/ubuntu-24.04` VMs on `libvirt` (`hostonly-noip` bridge `enbr99`) selected by `ENV['DEVICE']`: `COMPLIANT` (`provision-compliant.yml`: `bacserv`, `modbus_server.py`, `chrony`, `nginx`, `mock_ethtool.sh`), `NON-COMPLIANT` (`provision-non-compliant.yml`: `snmpd`, `vsftpd`, `telnetd`, `postfix`, `dovecot`, `x11vnc`, `restore_ethtool.sh`), `NON-COMPLIANT-TLS` (`provision-non-compliant-tls.yml`: OpenSSL 1.1.1u/3.1.4 + `http_server.py` + self-signed `nginx`), and `NOT-DETECTED` (`provision-not-detected.yml`: ARP toggle script, `ufw`, `curl-google.timer`).
- **CI & Lint Config**: `.github/workflows/{testing.yml,package.yml,security.yml,scorecard.yml,zap-dast.yaml}`, `.pylintrc`, `modules/ui/.eslintrc.json`, `modules/ui/.prettierrc.json`.

## Conventions & Testing

- **Python Style (`.pylintrc`)**: Google Python Style Guide—2-space indentation (`indent-string='  '`, `indent-after-paren=4`), 80-char line limit, consistent quotes (`check-quote-consistency=yes`). CI enforces zero issues via `testing/pylint/test_pylint`.
- **UI Style (`modules/ui/.eslintrc.json`, `.prettierrc.json`)**: Angular ESLint (`app` prefix, accessibility template rules) + Prettier (`tabWidth: 2`, `singleQuote: true`, `printWidth: 80`). Run `npm run lint` and `npm run format` in `modules/ui/`.
- **Framework, Report & Module Unit Tests (`testing/unit/`)**:
  - `testing/unit/framework/{session_test,test_orchestrator_test,models_test,util_test}.py`: `pytest` suites using `unittest.mock` (`run_framework_test.sh`).
  - `testing/unit/{conn,dns,ntp,protocol,services,tls}/*_module_test.py`: `unittest.TestCase` suites run inside each `testrun/<mod>-test` container (`run_test_module.sh`) against mounted PCAP, `ethtool`/`ifconfig`, cert, and golden HTML/JSON fixtures.
  - `testing/unit/report/report_test.py` and `testing/unit/risk_profile/risk_profile_test.py`: `unittest.TestCase` suites run in host `venv` (`run_report_test.sh`) validating HTML/PDF rendering and risk scoring.
  - Run everything via `bash testing/unit/run.sh`.
- **UI Unit Tests & Mocks (`modules/ui/src/app/`)**:
  - Karma/Jasmine `TestBed` specs (`**/*.spec.ts`) cover stores/effects (`provideMockStore`, `provideMockActions`, `@ngrx/signals` `CertificatesStore`), HTTP/MQTT services (`HttpClientTestingModule` + `HttpTestingController`, `ngx-mqtt` Subject mocks), interceptors/guards, and components/pages (`RouterTestingModule`, `MatDialogRef` stubs, `TestbedHarnessEnvironment` + `MatSelectHarness`, host wrappers, ARIA checks).
  - Shared test fixtures live in `modules/ui/src/app/mocks/{certificate,device,profile,reports,settings,testrun,topic,version}.mock.ts`.
  - Run `npm run test-headless` (or `CI=true npm run test-ci` with Chromium) in `modules/ui/`.
- **API & Integration Suites**:
  - `testing/api/test_api` (`test_api.py`): `pytest` suite spinning up `dummynet`/`endev0` (`macvlan`) + `ci_device_1` container to verify FastAPI endpoints (`http://127.0.0.1:8000`) against fixtures in `testing/api/`.
  - `testing/baseline/test_baseline` (`test_baseline.py`): `pytest` suite asserting DHCP DNS/NTP options, IP range, and NTP reachability on `ci_baseline` and `faux-dev`.
  - `testing/tests/test_tests` (`test_tests.py` + `test_tests.json`): `pytest` matrix running `bin/testrun --single-intf --no-ui` against `protocol_compliant`, `dns_*`, `services_*`, and `ntp_*` CI containers.
