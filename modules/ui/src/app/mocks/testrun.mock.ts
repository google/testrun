/**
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
  IResult,
  RequiredResult,
  ResultOfTestrun,
  StatusOfTestrun,
  TestrunStatus,
  TestsData,
} from '../model/testrun-status';
import { DeviceStatus } from '../model/device';

export const TEST_DATA_RESULT: IResult[] = [
  {
    name: 'dns.network.hostname_resolution',
    description: 'The device should resolve hostnames',
    result: 'Compliant',
    required_result: RequiredResult.Required,
  },
  {
    name: 'dns.network.from_dhcp',
    description:
      'The device should use the DNS server provided by the DHCP server',
    result: 'Non-Compliant',
    required_result: RequiredResult.Informational,
  },
  {
    name: 'dns.mdns',
    description: 'Does the device has MDNS',
    result: 'Not Started',
    required_result: RequiredResult.RequiredIfApplicable,
  },
];

export const TEST_DATA_RESULT_WITH_RECOMMENDATIONS: IResult[] = [
  {
    name: 'dns.network.from_dhcp',
    description:
      'The device should use the DNS server provided by the DHCP server',
    result: 'Non-Compliant',
    recommendations: [
      'An example of a step to resolve',
      'Disable any running NTP server',
    ],
    required_result: RequiredResult.Required,
  },
];

export const TEST_DATA_RESULT_WITH_ERROR: IResult[] = [
  {
    name: 'dns.network.hostname_resolution',
    description: 'The device should resolve hostnames',
    result: 'Compliant',
    required_result: RequiredResult.Required,
  },
  {
    name: 'dns.network.from_dhcp',
    description:
      'The device should use the DNS server provided by the DHCP server',
    result: 'Error',
    required_result: RequiredResult.Required,
  },
  {
    name: 'dns.mdns',
    description: 'Does the device has MDNS ',
    result: 'Not Started',
    required_result: RequiredResult.Required,
  },
];

/**
 * Error results without details to show, one per shape of missing details.
 * The API sends the first one, an empty list, for every test of a module that
 * ended without results, e.g. when the services module crashed.
 */
export const TEST_DATA_RESULT_WITH_EMPTY_ERROR_DETAILS: IResult[] = [
  {
    name: 'security.services.ftp',
    description:
      'Check FTP port 20/21 is disabled and FTP is not running on any port',
    result: 'Error',
    details: [],
    required_result: RequiredResult.Required,
  },
  {
    name: 'security.ssh.version',
    description: 'If the device is running a SSH server ensure it is SSHv2',
    result: 'Error',
    details: '',
    required_result: RequiredResult.Required,
  },
  {
    name: 'security.services.telnet',
    description:
      'Check TELNET port 23 is disabled and TELNET is not running on any port',
    result: 'Error',
    details: '   ',
    required_result: RequiredResult.Required,
  },
  {
    name: 'security.services.smtp',
    description:
      'Check SMTP ports 25, 465 and 587 are not enabled and SMTP is not running on any port.',
    result: 'Error',
    details: null,
    required_result: RequiredResult.Required,
  },
  {
    name: 'security.services.http',
    description: 'Check that there is no HTTP server running on any port',
    result: 'Error',
    required_result: RequiredResult.Required,
  },
  {
    name: 'security.services.pop',
    description:
      'Check POP ports 109 and 110 are disabled and POP is not running on any port',
    result: 'Error',
    details: ['', '  '],
    required_result: RequiredResult.Required,
  },
];

/** Error results with details to show in the test result dialog. */
export const TEST_DATA_RESULT_WITH_ERROR_DETAILS: IResult[] = [
  {
    name: 'ntp.network.ntp_support',
    description: 'An error occurred whilst running this test',
    result: 'Error',
    details: 'NTP server capture file not found',
    required_result: RequiredResult.Required,
  },
  {
    name: 'connection.dhcp_disconnect',
    description: 'An error occurred whilst running this test',
    result: 'Error',
    details: [
      'Device interface could not be resolved',
      'Switch did not respond to the interface status request',
    ],
    required_result: RequiredResult.Required,
  },
];

export const EMPTY_RESULT = new Array(100)
  .fill(null)
  .map(() => ({}) as IResult);

export const TEST_DATA: TestsData = {
  total: 26,
  results: TEST_DATA_RESULT,
};

const PROGRESS_DATA_RESPONSE = (
  status: StatusOfTestrun,
  finished: string | null,
  tests: TestsData | IResult[],
  report: string = '',
  result?: ResultOfTestrun
) => {
  const response = {
    status,
    mac_addr: '01:02:03:04:05:06',
    device: {
      status: DeviceStatus.VALID,
      manufacturer: 'Delta',
      model: '03-DIN-CPU',
      mac_addr: '01:02:03:04:05:06',
      firmware: '1.2.2',
    },
    started: '2023-06-22T09:20:00.123Z',
    finished,
    tests,
    report,
    export: '',
    tags: ['VSA', 'Other tag', 'And one more'],
  } as TestrunStatus;
  if (result) {
    response.result = result;
  }
  return response;
};

export const MOCK_PROGRESS_DATA_CANCELLING: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.Cancelling, null, TEST_DATA);
export const MOCK_PROGRESS_DATA_IN_PROGRESS: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.InProgress, null, TEST_DATA);
export const MOCK_PROGRESS_DATA_IN_PROGRESS_EMPTY: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.InProgress, null, []);
export const MOCK_PROGRESS_DATA_COMPLIANT: TestrunStatus =
  PROGRESS_DATA_RESPONSE(
    StatusOfTestrun.Complete,
    '2023-06-22T09:20:00.123Z',
    TEST_DATA,
    '/report/123',
    ResultOfTestrun.Compliant
  );

export const MOCK_PROGRESS_DATA_NON_COMPLIANT: TestrunStatus =
  PROGRESS_DATA_RESPONSE(
    StatusOfTestrun.Complete,
    '2023-06-22T09:20:00.123Z',
    TEST_DATA_RESULT,
    '/report/123',
    ResultOfTestrun.NonCompliant
  );

export const MOCK_PROGRESS_DATA_PROCEED: TestrunStatus = PROGRESS_DATA_RESPONSE(
  StatusOfTestrun.Proceed,
  '2023-06-22T09:20:00.123Z',
  TEST_DATA_RESULT,
  '/report/123',
  ResultOfTestrun.Compliant
);

export const MOCK_PROGRESS_DATA_CANCELLED: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.Cancelled, null, TEST_DATA);

export const MOCK_PROGRESS_DATA_CANCELLED_EMPTY: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.Cancelled, null, []);

export const MOCK_PROGRESS_DATA_MONITORING: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.Monitoring, null, TEST_DATA);

export const MOCK_PROGRESS_DATA_IDLE: TestrunStatus = PROGRESS_DATA_RESPONSE(
  StatusOfTestrun.Idle,
  null,
  []
);

export const MOCK_PROGRESS_DATA_NOT_STARTED: TestrunStatus = {
  ...MOCK_PROGRESS_DATA_IN_PROGRESS,
  status: StatusOfTestrun.Idle,
  started: null,
};

export const MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE: TestrunStatus = {
  ...MOCK_PROGRESS_DATA_IN_PROGRESS,
  status: StatusOfTestrun.WaitingForDevice,
  started: null,
};

export const MOCK_PROGRESS_DATA_STARTING: TestrunStatus = {
  ...MOCK_PROGRESS_DATA_IN_PROGRESS,
  status: StatusOfTestrun.Starting,
  started: null,
};

export const MOCK_PROGRESS_DATA_VALIDATING: TestrunStatus = {
  ...MOCK_PROGRESS_DATA_IN_PROGRESS,
  status: StatusOfTestrun.Validating,
  started: null,
};

export const MOCK_PROGRESS_DATA_WITH_ERROR: TestrunStatus =
  PROGRESS_DATA_RESPONSE(StatusOfTestrun.InProgress, null, {
    ...TEST_DATA,
    total: 3,
    results: TEST_DATA_RESULT_WITH_ERROR,
  });
