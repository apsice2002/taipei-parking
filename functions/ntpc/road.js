import { proxy } from '../../lib/ntpc-proxy.js';

export const onRequestGet = () => proxy('https://data.ntpc.gov.tw/api/datasets/54a507c4-c038-41b5-bf60-bbecb9d052c6/csv/file', 60);
