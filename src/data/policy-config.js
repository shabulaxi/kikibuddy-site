// Fill each value with the complete phrase that belongs in the policy sentence.
// Leave values blank until the operator confirms the business terms.
export const policyConfig = {
  serviceEmail: { zh: '2559972398@qq.com', en: '2559972398@qq.com' },
  returnWindow: { zh: '', en: '' },
  qualityIssueReportWindow: { zh: '', en: '' },
  returnInspectionWindow: { zh: '', en: '' },
  refundProcessingWindow: { zh: '', en: '' },
  orderProcessingWindow: { zh: '', en: '' },
  mainlandDeliveryWindow: { zh: '', en: '' },
  regionalDeliveryWindow: { zh: '', en: '' },
  internationalDeliveryWindow: { zh: '', en: '' },
  shippingRegions: { zh: '', en: '' },
  freeShippingThreshold: { zh: '', en: '' },
  shippingFee: { zh: '', en: '' },
  governingLaw: { zh: '', en: '' },
  disputeVenue: { zh: '', en: '' }
};

export const policyFieldFallbacks = {
  serviceEmail: { zh: '客服邮箱待填写', en: 'support email to be provided' },
  returnWindow: { zh: '退货期限待确认', en: 'the period to be confirmed by the operator' },
  qualityIssueReportWindow: { zh: '质量问题反馈期限待确认', en: 'the period to be confirmed by the operator' },
  returnInspectionWindow: { zh: '质检期限待确认', en: 'a period to be confirmed' },
  refundProcessingWindow: { zh: '退款到账周期待确认', en: 'refund timing to be confirmed' },
  orderProcessingWindow: { zh: '订单处理时限待确认', en: 'an order processing time to be confirmed' },
  mainlandDeliveryWindow: { zh: '中国大陆配送时效待确认', en: 'a Mainland China delivery estimate to be confirmed' },
  regionalDeliveryWindow: { zh: '港澳台配送时效待确认', en: 'a Hong Kong, Macau and Taiwan delivery estimate to be confirmed' },
  internationalDeliveryWindow: { zh: '海外配送时效待确认', en: 'an international delivery estimate to be confirmed' },
  shippingRegions: { zh: '具体配送地区待确认', en: 'shipping regions to be confirmed' },
  freeShippingThreshold: { zh: '免运费门槛待确认', en: 'a free shipping threshold to be confirmed' },
  shippingFee: { zh: '配送费用待确认', en: 'to be confirmed' },
  governingLaw: { zh: '适用法律待注册地确认', en: 'to be confirmed based on the registration location' },
  disputeVenue: {
    zh: '注册地待确认的有管辖权法院或仲裁机构',
    en: 'a court or arbitration body with jurisdiction in a venue to be confirmed after registration'
  }
};
