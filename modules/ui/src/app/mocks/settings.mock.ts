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
import {
  Adapters,
  SystemConfig,
  SystemInterfaces,
  SystemTestModulesResponse,
} from '../model/setting';

export const MOCK_SYSTEM_CONFIG_WITH_NO_DATA: SystemConfig = {
  network: {
    device_intf: '',
    internet_intf: '',
  },
  log_level: '',
  monitor_period: undefined,
};

export const MOCK_SYSTEM_CONFIG_WITH_DATA: SystemConfig = {
  network: {
    device_intf: 'mockDeviceKey',
    internet_intf: 'mockInternetKey',
  },
  log_level: 'DEBUG',
  monitor_period: 600,
};

export const MOCK_SYSTEM_CONFIG_WITH_SINGLE_PORT: SystemConfig = {
  network: {
    device_intf: 'mockDeviceKey',
    internet_intf: '',
  },
  log_level: 'DEBUG',
  monitor_period: 600,
  single_intf: true,
};

export const MOCK_INTERFACES: SystemInterfaces = {
  mockDeviceKey: 'mockDeviceValue',
  mockInternetKey: 'mockInternetValue',
};

export const MOCK_DEVICE_VALUE: SystemInterfaces = {
  key: 'mockDeviceKey',
  value: 'mockDeviceValue',
};
export const MOCK_INTERFACE_VALUE: SystemInterfaces = {
  key: 'mockInternetKey',
  value: 'mockInternetValue',
};
export const MOCK_LOG_VALUE: SystemInterfaces = {
  key: 'DEBUG',
  value: 'Every event will be logged',
};

export const MOCK_PERIOD_VALUE: SystemInterfaces = {
  key: '600',
  value: 'Very slow device',
};

export const MOCK_ADAPTERS: Adapters = {
  adapters_added: { mockNewInternetKey: 'mockNewInternetValue' },
  adapters_removed: { mockInternetKey: 'mockInternetValue' },
};

const MOCK_LOG_LEVEL_OPTIONS = [
  'DEBUG',
  'INFO',
  'WARNING',
  'ERROR',
  'CRITICAL',
];

export const MOCK_SYSTEM_TEST_MODULES: SystemTestModulesResponse = {
  test_modules: {
    connection: {
      display_name: 'Connection',
      timeout: { value: 1800, default: 1800, min: 180, max: 3600 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    services: {
      display_name: 'Services',
      timeout: { value: 1200, default: 1200, min: 120, max: 3600 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    tls: {
      display_name: 'TLS',
      timeout: { value: 540, default: 540, min: 60, max: 1800 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    protocol: {
      display_name: 'Protocol',
      timeout: { value: 300, default: 300, min: 30, max: 1200 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    ntp: {
      display_name: 'NTP',
      timeout: { value: 90, default: 90, min: 15, max: 600 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    dns: {
      display_name: 'DNS',
      timeout: { value: 30, default: 30, min: 10, max: 300 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
    baseline: {
      display_name: 'Baseline',
      timeout: { value: 30, default: 30, min: 10, max: 300 },
      log_level: {
        value: 'INFO',
        default: 'INFO',
        options: [...MOCK_LOG_LEVEL_OPTIONS],
      },
    },
  },
};
