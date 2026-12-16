/*
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { TestRunService } from '../../services/test-run.service';
import {
  FormKey,
  SettingOption,
  SystemConfig,
  SystemInterfaces,
  SystemTestModuleConfig,
  SystemTestModulesConfig,
  TestModuleSettingDefault,
} from '../../model/setting';
import { exhaustMap, switchMap, Observable, skip, take } from 'rxjs';
import { tap, withLatestFrom } from 'rxjs/operators';
import * as AppActions from '../../store/actions';
import { Store } from '@ngrx/store';
import { AppState } from '../../store/state';
import {
  selectAdapters,
  selectHasConnectionSettings,
  selectInterfaces,
  selectSystemConfig,
  selectSystemStatus,
} from '../../store/selectors';
import { FormControl, FormGroup } from '@angular/forms';
import { fetchInterfaces, fetchSystemConfig } from '../../store/actions';

export interface SettingsComponentState {
  hasConnectionSettings: boolean;
  isSubmitting: boolean;
  isLessThanOneInterface: boolean;
  deviceOptions: SystemInterfaces;
  internetOptions: SystemInterfaces;
  logLevelOptions: { [key: string]: string };
  monitoringPeriodOptions: SystemInterfaces;
}

export const LOG_LEVELS = {
  DEBUG: 'Every event will be logged',
  INFO: 'Normal events and issues',
  WARNING: 'Warnings, errors, critical issues',
  ERROR: 'Errors and critical problems',
  CRITICAL: 'Critical problems',
};

export const MONITORING_PERIOD = {
  30: 'Extremely fast device',
  60: '',
  120: '',
  240: '',
  300: 'Optimal',
  360: '',
  420: '',
  480: '',
  560: '',
  600: 'Very slow device',
};

// Defaults match modules/test/*/conf/module_config.json (and DEFAULT_LOG_LEVEL
// in docker_module.py); min/max enforce the UI timeout boundaries per module.
export const TEST_MODULE_DEFAULTS: readonly TestModuleSettingDefault[] = [
  {
    name: 'connection',
    description: 'Layer 2/3 connectivity, DHCP and IP addressing',
    logLevel: 'INFO',
    timeout: 1800,
    minTimeout: 500,
    maxTimeout: 2400,
  },
  {
    name: 'dns',
    description: 'DNS server usage and name resolution',
    logLevel: 'INFO',
    timeout: 30,
    minTimeout: 10,
    maxTimeout: 180,
  },
  {
    name: 'ntp',
    description: 'Network time synchronization',
    logLevel: 'INFO',
    timeout: 90,
    minTimeout: 20,
    maxTimeout: 180,
  },
  {
    name: 'protocol',
    description: 'BACnet and Modbus protocol support',
    logLevel: 'INFO',
    timeout: 300,
    minTimeout: 30,
    maxTimeout: 600,
  },
  {
    name: 'services',
    description: 'Open ports and running network services',
    logLevel: 'INFO',
    timeout: 1200,
    minTimeout: 200,
    maxTimeout: 1800,
  },
  {
    name: 'tls',
    description: 'TLS versions and certificate validation',
    logLevel: 'INFO',
    timeout: 540,
    minTimeout: 100,
    maxTimeout: 900,
  },
];

// Per-module timeout presets (seconds): 10s steps below 100 and 100s steps
// from 100 upward, always including exact min, default, and max.
export const TEST_MODULE_BASE_TIMEOUT_OPTIONS: ReadonlyMap<
  string,
  readonly number[]
> = new Map(
  TEST_MODULE_DEFAULTS.map(mod => {
    const values = new Set<number>([
      mod.minTimeout,
      mod.timeout,
      mod.maxTimeout,
    ]);
    let value = mod.minTimeout;
    while (value <= mod.maxTimeout) {
      values.add(value);
      const step = value < 100 ? 10 : 100;
      value = Math.floor(value / step) * step + step;
    }
    return [mod.name, Array.from(values).sort((a, b) => a - b)];
  })
);

export function isValidModuleTimeout(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function resolveModuleLogLevel(
  saved: string | undefined,
  fallback: string
): string {
  const logLevels: { [key: string]: string } = LOG_LEVELS;
  return saved && logLevels[saved] !== undefined ? saved : fallback;
}

export function resolveModuleTimeout(
  saved: number | undefined,
  fallback: number
): number {
  return isValidModuleTimeout(saved) ? saved : fallback;
}
@Injectable()
export class GeneralSettingsStore extends ComponentStore<SettingsComponentState> {
  private testRunService = inject(TestRunService);
  private store = inject<Store<AppState>>(Store);

  private static readonly DEFAULT_LOG_LEVEL = 'INFO';
  private static readonly DEFAULT_MONITORING_PERIOD = '300';
  private hasConnectionSettings$ = this.store.select(
    selectHasConnectionSettings
  );

  private adapters$ = this.store.select(selectAdapters);
  systemStatus$ = this.store.select(selectSystemStatus);
  private isSubmitting$ = this.select(state => state.isSubmitting);
  private isLessThanOneInterfaces$ = this.select(
    state => state.isLessThanOneInterface
  );
  private interfaces$: Observable<SystemInterfaces> =
    this.store.select(selectInterfaces);
  private systemConfig$: Observable<SystemConfig> =
    this.store.select(selectSystemConfig);
  private deviceOptions$ = this.select(state => state.deviceOptions);
  private internetOptions$ = this.select(state => state.internetOptions);
  private logLevelOptions$ = this.select(state => state.logLevelOptions);
  private monitoringPeriodOptions$ = this.select(
    state => state.monitoringPeriodOptions
  );
  viewModel$ = this.select({
    systemConfig: this.systemConfig$,
    hasConnectionSettings: this.hasConnectionSettings$,
    isSubmitting: this.isSubmitting$,
    isLessThanOneInterface: this.isLessThanOneInterfaces$,
    interfaces: this.interfaces$,
    deviceOptions: this.deviceOptions$,
    internetOptions: this.internetOptions$,
    logLevelOptions: this.logLevelOptions$,
    monitoringPeriodOptions: this.monitoringPeriodOptions$,
  });

  setIsSubmitting = this.updater((state, isSubmitting: boolean) => ({
    ...state,
    isSubmitting,
  }));

  setInterfaces = this.updater((state, interfaces: SystemInterfaces) => {
    return {
      ...state,
      deviceOptions: interfaces,
      internetOptions: interfaces,
      isLessThanOneInterface: Object.keys(interfaces).length < 1,
    };
  });

  statusLoaded = this.effect(() => {
    return this.interfaces$.pipe(
      skip(1),
      tap(interfaces => {
        this.setInterfaces(interfaces);
      })
    );
  });

  getInterfaces = this.effect(trigger$ => {
    return trigger$.pipe(
      tap(() => {
        this.store.dispatch(fetchInterfaces());
      })
    );
  });

  /**
   * Fetches the network interfaces again and calls `onInterfacesRefresh` once
   * the fetched interfaces are in the store.
   */
  refreshInterfaces = this.effect<{ onInterfacesRefresh: () => void }>(
    trigger$ => {
      return trigger$.pipe(
        tap(() => {
          this.store.dispatch(fetchInterfaces());
        }),
        switchMap(({ onInterfacesRefresh }) =>
          this.interfaces$.pipe(
            // Skips the interfaces that were in the store before the refresh.
            skip(1),
            take(1),
            tap(() => onInterfacesRefresh())
          )
        )
      );
    }
  );

  getSystemConfig = this.effect(trigger$ => {
    return trigger$.pipe(
      tap(() => {
        this.store.dispatch(fetchSystemConfig());
      })
    );
  });

  updateSystemConfig = this.effect<{
    onSystemConfigUpdate: () => void;
    config: SystemConfig;
  }>(trigger$ => {
    return trigger$.pipe(
      withLatestFrom(this.systemConfig$),
      exhaustMap(([trigger, currentConfig]) => {
        const mergedConfig = this.mergeSystemConfig(
          currentConfig,
          trigger.config
        );
        return this.testRunService.createSystemConfig(mergedConfig).pipe(
          tap(() => {
            this.store.dispatch(
              AppActions.fetchSystemConfigSuccess({
                systemConfig: mergedConfig,
              })
            );
            trigger.onSystemConfigUpdate();
          })
        );
      })
    );
  });

  setFormDisable = this.effect((formGroup$: Observable<FormGroup>) => {
    return formGroup$.pipe(
      tap(formGroup => {
        formGroup.disable();
      })
    );
  });

  setFormEnable = this.effect((formGroup$: Observable<FormGroup>) => {
    return formGroup$.pipe(
      withLatestFrom(this.systemConfig$),
      tap(([formGroup, config]) => {
        formGroup.enable();
        if (config.single_intf) {
          this.disableInternetInterface(formGroup);
        }
      })
    );
  });

  setDefaultFormValues = this.effect((formGroup$: Observable<FormGroup>) => {
    return formGroup$.pipe(
      switchMap(formGroup =>
        this.systemConfig$.pipe(
          withLatestFrom(this.deviceOptions$, this.internetOptions$),
          tap(([config, deviceOptions, internetOptions]) => {
            if (config.single_intf) {
              this.disableInternetInterface(formGroup);
            } else {
              this.setDefaultInternetInterfaceValue(
                config.network?.internet_intf,
                internetOptions,
                formGroup
              );
            }

            this.setDefaultDeviceInterfaceValue(
              config.network?.device_intf,
              deviceOptions,
              formGroup
            );
            this.setDefaultLogLevelValue(
              config.log_level,
              LOG_LEVELS,
              formGroup
            );
            this.setDefaultMonitoringPeriodValue(
              config.monitor_period?.toString(),
              MONITORING_PERIOD,
              formGroup
            );
            this.setDefaultTestModulesValues(config.test_modules, formGroup);
          })
        )
      )
    );
  });

  adaptersUpdate = this.effect(() => {
    return this.adapters$.pipe(
      skip(1),
      withLatestFrom(this.interfaces$),
      tap(([adapters, interfaces]) => {
        const updatedInterfaces = { ...interfaces };
        if (adapters.adapters_added) {
          this.addInterfaces(adapters.adapters_added, updatedInterfaces);
        }
        if (adapters.adapters_removed) {
          this.removeInterfaces(adapters.adapters_removed, updatedInterfaces);
        }
        this.updateInterfaces(updatedInterfaces);
      })
    );
  });

  private updateInterfaces(interfaces: SystemInterfaces) {
    this.store.dispatch(
      AppActions.fetchInterfacesSuccess({ interfaces: interfaces })
    );
    this.setInterfaces(interfaces);
  }

  private addInterfaces(
    newInterfaces: SystemInterfaces,
    interfaces: SystemInterfaces
  ): void {
    for (const [key, value] of Object.entries(newInterfaces)) {
      interfaces[key] = value;
    }
  }

  private removeInterfaces(
    interfacesToDelete: SystemInterfaces,
    interfaces: SystemInterfaces
  ): void {
    for (const key of Object.keys(interfacesToDelete)) {
      delete interfaces[key];
    }
  }

  private setDefaultDeviceInterfaceValue(
    value: string | undefined,
    options: { [key: string]: string },
    formGroup: FormGroup
  ): void {
    this.setDefaultValue(
      value,
      '',
      options,
      formGroup.get(FormKey.DEVICE) as FormControl
    );
  }

  private setDefaultInternetInterfaceValue(
    value: string | undefined,
    options: { [key: string]: string },
    formGroup: FormGroup
  ): void {
    this.setDefaultValue(
      value,
      '',
      options,
      formGroup.get(FormKey.INTERNET) as FormControl
    );
  }

  private setDefaultLogLevelValue(
    value: string | undefined,
    options: { [key: string]: string },
    formGroup: FormGroup
  ): void {
    this.setDefaultValue(
      value,
      GeneralSettingsStore.DEFAULT_LOG_LEVEL,
      options,
      formGroup.get(FormKey.LOG_LEVEL) as FormControl
    );
  }

  private setDefaultMonitoringPeriodValue(
    value: string | undefined,
    options: { [key: string]: string },
    formGroup: FormGroup
  ): void {
    this.setDefaultValue(
      value,
      GeneralSettingsStore.DEFAULT_MONITORING_PERIOD,
      options,
      formGroup.get(FormKey.MONITOR_PERIOD) as FormControl
    );
  }

  private mergeSystemConfig(
    currentConfig: SystemConfig,
    nextConfig: SystemConfig
  ): SystemConfig {
    const merged: SystemConfig = { ...currentConfig, ...nextConfig };
    if (nextConfig.test_modules === undefined) {
      return merged;
    }

    const managedNames = new Set(TEST_MODULE_DEFAULTS.map(m => m.name));
    const mergedModules: SystemTestModulesConfig = {};
    for (const [name, entry] of Object.entries(
      currentConfig.test_modules ?? {}
    )) {
      if (!managedNames.has(name)) {
        mergedModules[name] = entry;
      }
    }

    for (const mod of TEST_MODULE_DEFAULTS) {
      const existing = currentConfig.test_modules?.[mod.name];
      const rest: Record<string, unknown> = existing ? { ...existing } : {};
      delete rest['log_level'];
      delete rest['timeout'];
      const updated: SystemTestModuleConfig = {
        ...rest,
        ...nextConfig.test_modules[mod.name],
      };
      if (Object.keys(updated).length > 0) {
        mergedModules[mod.name] = updated;
      }
    }

    if (
      Object.keys(mergedModules).length > 0 ||
      currentConfig.test_modules !== undefined
    ) {
      // Explicit `{}` is required when clearing saved overrides because
      // session.set_config merges updates via dict.update().
      merged.test_modules = mergedModules;
    } else {
      delete merged.test_modules;
    }
    return merged;
  }

  private setDefaultTestModulesValues(
    testModules: SystemTestModulesConfig | undefined,
    formGroup: FormGroup
  ): void {
    const modulesGroup = formGroup.get(
      FormKey.TEST_MODULES
    ) as FormGroup | null;
    if (!modulesGroup) {
      return;
    }
    for (const mod of TEST_MODULE_DEFAULTS) {
      const moduleGroup = modulesGroup.get(mod.name) as FormGroup | null;
      if (!moduleGroup) {
        continue;
      }
      const saved = testModules?.[mod.name];
      moduleGroup.setValue({
        log_level: resolveModuleLogLevel(saved?.log_level, mod.logLevel),
        timeout: resolveModuleTimeout(saved?.timeout, mod.timeout),
      });
    }
  }

  private disableInternetInterface(formGroup: FormGroup) {
    const internetControl = formGroup.get(FormKey.INTERNET) as FormControl;
    internetControl.disable();
  }

  private setDefaultValue(
    value: string | undefined,
    defaultValue: string | undefined,
    options: { [key: string]: string },
    control: FormControl
  ): void {
    if (value && options[value] !== undefined) {
      const internetData = this.transformValueToObj(value, options);
      control.setValue(internetData);
    } else if (defaultValue !== undefined) {
      const internetData = this.transformValueToObj(defaultValue, options);
      control.setValue(internetData);
    }
  }

  private transformValueToObj(
    value: string,
    options: { [key: string]: string }
  ): SettingOption {
    return {
      key: value,
      value: options[value],
    };
  }

  constructor() {
    super({
      hasConnectionSettings: false,
      isSubmitting: false,
      isLessThanOneInterface: false,
      deviceOptions: {},
      internetOptions: {},
      logLevelOptions: LOG_LEVELS,
      monitoringPeriodOptions: MONITORING_PERIOD,
    });
  }
}
