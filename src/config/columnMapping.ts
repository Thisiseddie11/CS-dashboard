/**
 * Column mapping configuration.
 *
 * Keys are the internal normalized field names.
 * Values are arrays of possible CSV header variations (case-insensitive).
 * Add or modify entries here to support different CSV formats.
 */
export const COLUMN_MAP: Record<string, string[]> = {
  date:                ['date', 'dt', 'day', 'report_date'],
  creationTime:        ['creation time', 'creation_time', 'created_at', 'timestamp', 'datetime'],
  /**
   * Chat vs email (e.g. "Just chats" / "Just emails").
   * In the KPI export the column is **Case Origin** (often column C) — map here, not under `caseOrigin`.
   */
  contactChannel: [
    'case origin',
    'case_origin',
    'channel of contact',
    'contact channel',
    'kpi channel',
    'email or chat',
    'emails or chats',
    'channel',
  ],
  /** Distinguish from the KPI "Case Origin" column — use `contactChannel` for that header. */
  caseOrigin: ['origin', 'source'],
  operator:            ['operator', 'agent', 'op_name', 'agent_name', 'handler', 'rep', 'representative'],
  userId:              ['user id', 'user_id', 'userid', 'customer_id', 'cust_id'],
  resolution:          ['resolution', 'resolved', 'resolution_status'],
  requestStatus:       ['request status', 'request_status', 'req_status'],
  caseNumber:          ['case number', 'case_number', 'case_id', 'ticket_id', 'id'],
  language:            ['language', 'lang', 'locale'],
  sentiment:           ['question_0', 'sentiment', 'csat', 'satisfaction', 'feedback', 'survey'],
  speedOfAnswer:       ['speed of answer', 'speed_of_answer', 'asa', 'answer_speed'],
  waitingTime:         ['waiting time', 'waiting_time', 'awt', 'wait_time', 'queue_time'],
  serviceLevel:        ['service level', 'service_level', 'sl', 'sla'],
  replyTime:           ['reply time', 'reply_time', 'first_reply_time', 'frt'],
  handleTime:          ['handle time', 'handle_time', 'aht', 'total_handle_time'],
  handleTimeByOperator:['handle time by operator', 'handle_time_by_operator', 'operator_handle_time'],
  handleTimeByStrike:  ['handle time by strike', 'handle_time_by_strike', 'strike_handle_time', 'bot_handle_time'],
  vertical:            ['vertical', 'product', 'business_line', 'service'],
  whoContacts:         ['who contacts', 'who_contacts', 'contact_type', 'user_type', 'customer_type'],
  contactCategory:     ['contact category', 'contact_category', 'category', 'issue_category'],
  contactReason:       ['contact reason', 'contact_reason', 'reason', 'issue_reason'],
  reasonDetails:       ['reason details', 'reason_details', 'detail', 'sub_reason'],
  region:              ['region', 'area', 'zone'],
  country:             ['country', 'country_name'],
  city:                ['city', 'city_name', 'location'],
  status:              ['status', 'case_status', 'ticket_status'],
  subStatus:           ['sub status', 'sub_status', 'substatus'],
};

export const REQUIRED_COLUMNS = [
  'date',
  'operator',
  'sentiment',
  'status',
];

export const RECOMMENDED_COLUMNS = [
  'creationTime',
  'speedOfAnswer',
  'waitingTime',
  'handleTime',
  'serviceLevel',
  'country',
  'city',
  'language',
  'contactCategory',
  'contactReason',
  'vertical',
  'whoContacts',
  'contactChannel',
];
