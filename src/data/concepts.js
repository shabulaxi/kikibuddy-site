const concept = ({ slug, name_zh, name_en, category, tagline_zh, tagline_en, image, video_mp4 = null, video_webm = null }) => ({
  slug,
  name_zh,
  name_en,
  category,
  tagline_zh,
  tagline_en,
  image,
  video_mp4,
  video_webm,
  isConcept: true
});

const exploratoryCopy = {
  tagline_zh: '概念系列 · 产品方案持续探索中。',
  tagline_en: 'Concept series · The product direction is still being explored.'
};
const neutralPoster = '/assets/8c05addb232f7fd9.webp';

export const concepts = [
  concept({
    slug: 'sleep-pod', name_zh: '宠物睡眠舱', name_en: 'Pet Sleep Pod',
    category: { key: 'home', zh: '家居', en: 'Home' },
    tagline_zh: '一个让午后慢下来的位置。', tagline_en: 'A place for the afternoon to slow down.',
    image: '/assets/8ef61a8da040fae2.webp',
    video_mp4: '/video/loops/concept-cat-bed-loop.mp4',
    video_webm: '/video/loops/concept-cat-bed-loop.webm'
  }),
  concept({
    slug: 'ceramic-double-bowl', name_zh: '陶瓷双碗', name_en: 'Ceramic Double Bowl',
    category: { key: 'home', zh: '家居', en: 'Home' },
    tagline_zh: '把每一餐放回自己的节奏。', tagline_en: 'Bring every meal back to its own rhythm.',
    image: '/assets/bc346959fbaa167d.webp',
    video_mp4: '/video/loops/concept-ceramic-bowls-loop.mp4',
    video_webm: '/video/loops/concept-ceramic-bowls-loop.webm'
  }),
  concept({
    slug: 'play-wand-set', name_zh: '逗猫棒套装', name_en: 'Play Wand Set',
    category: { key: 'play', zh: '玩乐', en: 'Play' },
    tagline_zh: '留一点时间，只用来玩。', tagline_en: 'Make a little time that is only for play.',
    image: '/assets/d3e376b9bbd8e3b6.webp',
    video_mp4: '/video/loops/concept-cat-teaser-set-loop.mp4',
    video_webm: '/video/loops/concept-cat-teaser-set-loop.webm'
  }),
  concept({
    slug: 'pet-leash', name_zh: '宠物牵引绳', name_en: 'Pet Leash',
    category: { key: 'outdoor', zh: '出行', en: 'Outdoors' },
    tagline_zh: '一起走远一点。', tagline_en: 'Go a little further, together.',
    image: '/assets/bd580dd3f91267da.webp',
    video_mp4: '/video/loops/concept-dog-leash-set-loop.mp4',
    video_webm: '/video/loops/concept-dog-leash-set-loop.webm'
  }),
  concept({
    slug: 'pet-grooming-set', name_zh: '宠物洗护套装', name_en: 'Pet Grooming Set',
    category: { key: 'grooming', zh: '洗护', en: 'Grooming' },
    tagline_zh: '让洗澡回到一种舒服的仪式。', tagline_en: 'Bring the bath back to a comfortable ritual.',
    image: '/assets/4d44c3de53a9e7ac.webp',
    video_mp4: '/video/loops/concept-pet-grooming-set-loop.mp4',
    video_webm: '/video/loops/concept-pet-grooming-set-loop.webm'
  }),
  concept({
    slug: 'durable-disc', name_zh: '耐咬飞盘', name_en: 'Durable Disc',
    category: { key: 'play', zh: '玩乐', en: 'Play' },
    tagline_zh: '在风里，跑得尽兴。', tagline_en: 'Run freely, wherever the day takes you.',
    image: '/assets/387dd348f4f3b86a.webp',
    video_mp4: '/video/loops/concept-dog-frisbee-loop.mp4',
    video_webm: '/video/loops/concept-dog-frisbee-loop.webm'
  }),
  concept({
    slug: 'freeze-dried-treats', name_zh: '冻干零食礼包', name_en: 'Freeze-Dried Treats',
    category: { key: 'food', zh: '零食', en: 'Treats' },
    tagline_zh: '简单的奖励，刚刚好。', tagline_en: 'A simple reward, just enough.',
    image: '/assets/98e42249eeb7a238.webp',
    video_mp4: '/video/loops/concept-freeze-dried-treats-loop.mp4',
    video_webm: '/video/loops/concept-freeze-dried-treats-loop.webm'
  }),
  concept({
    slug: 'pet-blanket', name_zh: '宠物毯', name_en: 'Pet Blanket',
    category: { key: 'home', zh: '家居', en: 'Home' },
    tagline_zh: '把熟悉的气味带到每个角落。', tagline_en: 'Bring a familiar feeling to every corner.',
    image: '/assets/d807874ae1249b9a.webp',
    video_mp4: '/video/loops/concept-pet-blanket-loop.mp4',
    video_webm: '/video/loops/concept-pet-blanket-loop.webm'
  }),
  concept({
    slug: 'pet-raincoat', name_zh: '宠物雨衣', name_en: 'Pet Raincoat',
    category: { key: 'outdoor', zh: '出行', en: 'Outdoors' },
    ...exploratoryCopy,
    image: neutralPoster
  }),
  concept({
    slug: 'pet-pool', name_zh: '宠物泳池', name_en: 'Pet Pool',
    category: { key: 'outdoor', zh: '出行', en: 'Outdoors' },
    ...exploratoryCopy,
    image: neutralPoster
  }),
  concept({
    slug: 'massage-comb', name_zh: '宠物按摩梳', name_en: 'Pet Massage Comb',
    category: { key: 'grooming', zh: '洗护', en: 'Grooming' },
    ...exploratoryCopy,
    image: neutralPoster
  }),
  concept({
    slug: 'toy-ball', name_zh: '宠物玩具球', name_en: 'Pet Toy Ball',
    category: { key: 'play', zh: '玩乐', en: 'Play' },
    ...exploratoryCopy,
    image: neutralPoster
  }),
  concept({
    slug: 'travel-suitcase', name_zh: '宠物旅行箱', name_en: 'Pet Travel Suitcase',
    category: { key: 'travel', zh: '旅行', en: 'Travel' },
    ...exploratoryCopy,
    image: neutralPoster
  })
];
