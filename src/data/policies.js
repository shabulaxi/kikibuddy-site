import { policyConfig, policyFieldFallbacks } from './policy-config.js';

export const policies = [
  {
    "slug": "returns",
    "title_zh": "退换货政策",
    "title_en": "Returns & Refunds",
    "zh": [
      "未使用、未开封且不影响二次销售的商品，可在自签收之日起 {{returnWindow}} 内申请退货退款。",
      "出于卫生与安全考虑，已开封的护理类产品不支持无理由退货；如出现质量问题（破损、漏液、过敏异常反应），请在签收后 {{qualityIssueReportWindow}} 联系我们并提供照片，我们将为您补发或全额退款。",
      "定制类、清仓特价商品不支持退换（质量问题除外）。",
      "退货流程：发送邮件至 {{serviceEmail}} 并注明订单号与原因 → 我们确认后发送退货指引 → 寄回后 {{returnInspectionWindow}} 完成质检 → 退款原路返回，到账时间视支付渠道而定（{{refundProcessingWindow}}）。",
      "非质量问题的退货运费由买家承担；质量问题由我们承担。"
    ],
    "en": [
      "Unopened, unused items in resalable condition may be returned during {{returnWindow}} after delivery for a full refund.",
      "For hygiene and safety reasons, opened care products cannot be returned for change-of-mind. If your item arrives damaged, leaking, or causes an unusual reaction, contact us during {{qualityIssueReportWindow}} after delivery with photos — we will replace it or refund you in full.",
      "Personalised and final-sale items are not eligible for returns (quality issues excepted).",
      "To start a return: email {{serviceEmail}} with your order number and reason. Once confirmed, we will send return instructions. Inspection takes {{returnInspectionWindow}} after your returned item arrives. Refunds are issued to the original payment method, with processing time depending on the payment provider ({{refundProcessingWindow}}).",
      "Return shipping is covered by the buyer for change-of-mind returns, and by us for quality issues."
    ]
  },
  {
    "slug": "shipping",
    "title_zh": "配送政策",
    "title_en": "Shipping Policy",
    "zh": [
      "订单将在 {{orderProcessingWindow}} 内处理并发出（周末及节假日顺延）。",
      "配送范围：{{shippingRegions}}。配送时效（参考）：中国大陆 {{mainlandDeliveryWindow}}；港澳台 {{regionalDeliveryWindow}}；海外 {{internationalDeliveryWindow}}，偏远地区可能延长。",
      "运费：免运费门槛为 {{freeShippingThreshold}}；未达门槛的配送费用为 {{shippingFee}}（以结算时显示为准）。",
      "发货后我们会将物流单号发送至您的邮箱，可在订单页查询进度。",
      "因地址填写错误导致的退件，重新发货的运费由买家承担；海关税费由收件人按当地法规承担。"
    ],
    "en": [
      "Orders are processed and dispatched within {{orderProcessingWindow}} (weekends and holidays excluded).",
      "Shipping regions: {{shippingRegions}}. Estimated delivery: Mainland China {{mainlandDeliveryWindow}}; Hong Kong / Macau / Taiwan {{regionalDeliveryWindow}}; International {{internationalDeliveryWindow}}. Remote areas may take longer.",
      "Free shipping starts at {{freeShippingThreshold}}. Orders below this threshold have a shipping fee of {{shippingFee}}, shown at checkout.",
      "A tracking number will be emailed to you once your order ships.",
      "Re-delivery costs for packages returned due to an incorrect address are borne by the buyer. Customs duties, where applicable, are the recipient's responsibility."
    ]
  },
  {
    "slug": "privacy",
    "title_zh": "隐私政策",
    "title_en": "Privacy Policy",
    "zh": [
      "表单信息：咨询购买表单会收集您填写的姓名、联系方式、咨询产品和留言；订阅表单会在本地校验您输入的邮箱地址。请勿在表单中填写支付信息。",
      "信息用途：咨询表单提交的信息通过 Netlify Forms 发送给站点运营者，用于回复您的咨询。网站不会因填写订阅表单而承诺您已加入邮件列表。",
      "语言偏好：网站会将您选择的语言保存在当前浏览器的 localStorage 中，以便下次访问时继续使用该语言。",
      "您的权利：可通过 {{serviceEmail}} 联系我们，查询、更正或删除咨询表单中提交的个人信息。",
      "当前网站不提供购物车、账户登录、结账或支付功能。",
      "本政策更新时将在本页公示。"
    ],
    "en": [
      "Forms: the purchase inquiry form asks for your name, contact details, selected product and message. The subscription form validates the email address you enter in your browser. Do not submit payment details through these forms.",
      "Use and handling: purchase inquiry submissions are sent to the site operator through Netlify Forms so we can respond. Entering an email in the subscription form does not mean that you have been added to a mailing list.",
      "Language preference: the site saves your selected language in this browser's localStorage so it can be used on your next visit.",
      "Your rights: contact us at {{serviceEmail}} to request access to, correction of, or deletion of personal information submitted through the inquiry form.",
      "This site currently has no shopping cart, account login, checkout or payment features.",
      "Updates to this policy will be posted on this page."
    ]
  },
  {
    "slug": "terms",
    "title_zh": "服务条款",
    "title_en": "Terms of Service",
    "zh": [
      "本站商品信息（图片、描述、价格）力求准确，如因系统或人为误差出现明显错误，我们有权在联系您后修正或取消订单并全额退款。",
      "宠物护理产品请按说明使用；如宠物出现持续不适，请立即停用并咨询兽医。本站产品为日常护理用品，不能替代兽医诊疗。",
      "订单支付成功即视为合同成立；因缺货无法履约时，我们将第一时间通知并全额退款。",
      "本站全部图文与视频版权归 KikiBuddy 所有，未经授权禁止商用转载。",
      "条款适用法律：{{governingLaw}}；争议协商不成，将提交至 {{disputeVenue}} 解决。"
    ],
    "en": [
      "We work to keep product information accurate. In the event of an obvious pricing or listing error, we may contact you to correct or cancel the order with a full refund.",
      "Our products are for routine pet care. Please follow the directions for use; if discomfort persists, stop use and consult a veterinarian. Our products are not a substitute for veterinary treatment.",
      "A completed payment constitutes an order contract. If an item is out of stock, we will notify you promptly and refund in full.",
      "All text, images and video on this site are the property of KikiBuddy and may not be reproduced commercially without permission.",
      "The applicable law will be {{governingLaw}}. Any dispute not resolved through consultation will be submitted to {{disputeVenue}}."
    ]
  }
];

export function policyParagraphs(policy, language, config = policyConfig) {
  const lang = language === 'en' ? 'en' : 'zh';
  return (policy?.[lang] ?? []).map((paragraph) => paragraph.replace(/\{\{([A-Za-z][A-Za-z0-9]*)\}\}/g, (token, key) => {
    const configuredValue = config?.[key];
    const value = typeof configuredValue === 'string' ? configuredValue : configuredValue?.[lang];
    return typeof value === 'string' && value.trim()
      ? value.trim()
      : policyFieldFallbacks[key]?.[lang] ?? (lang === 'zh' ? '待站长确认' : 'to be confirmed');
  }));
}
