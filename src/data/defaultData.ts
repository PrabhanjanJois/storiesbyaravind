import studioDataJson from "./studioData.json";
import factoryDefaultsJson from "./factoryDefaults.json";

export interface ShootType {
  id: number;
  title: string;
  tag: string;
  price?: string;
  desc: string;
  url: string;
}

export interface CustomServiceTag {
  id: string;
  name: string;
  tag: string;
  price: number;
  desc?: string;
}

export interface CustomEventTag {
  id: string;
  name: string;
  base?: number;
}

export interface HeroSlide {
  id: number;
  title: string;
  tag: string;
  location: string;
  image: string;
  accentText?: string;
  shootLink?: string;
}

export interface GalleryItem {
  id: number;
  title: string;
  loc: string;
  cat: string;
  url: string;
  storyId?: number;
}

export interface PackageTier {
  name: string;
  price: string;
  badge?: string;
  features: string[];
}

export interface TestimonialItem {
  id: number;
  couple: string;
  shootType: string;
  loc: string;
  quote: string;
  rating: number;
  year: string;
  highlight: string;
}

export interface HampiLocationItem {
  id: number;
  name: string;
  tagline: string;
  description: string;
  bestTime: string;
  vibe: string;
  recommendedOutfits: string;
  image: string;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: "booking" | "deliverables" | "hampi" | "coverage";
}

export interface StoryPhoto {
  url: string;
  caption: string;
}

export interface FeaturedStoryItem {
  id: number;
  title: string;
  subtitle: string;
  couple: string;
  location: string;
  eventDate: string;
  coverImage: string;
  summary: string;
  quote: string;
  photos: StoryPhoto[];
}

export interface StudioData {
  editMode: boolean;
  brandName: string;
  brandSub: string;
  nav1: string;
  nav2: string;
  nav3: string;
  nav4: string;
  nav5: string;
  navBtnText: string;
  heroBadge: string;
  heroTitle: string;
  heroDesc: string;
  heroBtn1: string;
  heroBtn2: string;
  stat1Num: string;
  stat1Label: string;
  stat2Num: string;
  stat2Label: string;
  stat3Num: string;
  stat3Label: string;
  shootsTag: string;
  shootsHeading: string;
  shootsSub: string;
  galleryTag: string;
  galleryTitle: string;
  founderName: string;
  founderRole: string;
  aboutTag: string;
  aboutHeading: string;
  aboutP1: string;
  aboutP2: string;
  aboutBox1Label: string;
  aboutSpec: string;
  aboutBox2Label: string;
  aboutLoc: string;
  hampiGuideTag: string;
  hampiGuideHeading: string;
  hampiGuideSub: string;
  testimonialsTag: string;
  testimonialsHeading: string;
  testimonialsSub: string;
  estimatorTag: string;
  estimatorHeading: string;
  estimatorSub: string;
  faqTag: string;
  faqHeading: string;
  faqSub: string;
  pkgTag: string;
  pkgHeading: string;
  contactTag: string;
  contactHeading: string;
  contactSub: string;
  lblPhone: string;
  phone: string;
  whatsapp: string;
  lblEmail: string;
  email: string;
  lblAddress: string;
  address: string;
  lblIg: string;
  instagram: string;
  formHeading: string;
  formSub: string;
  footerBrand: string;
  footerTagline: string;
  footerCopy: string;
  heroImage: string;
  heroSlides: HeroSlide[];
  founderImage: string;
  shootTypes: ShootType[];
  gallery: GalleryItem[];
  packages: PackageTier[];
  testimonials: TestimonialItem[];
  hampiLocations: HampiLocationItem[];
  faqs: FaqItem[];
  featuredStories: FeaturedStoryItem[];
  customServiceTags?: CustomServiceTag[];
  customEventTags?: CustomEventTag[];
}

export const DEFAULT_STUDIO_DATA: StudioData = studioDataJson as StudioData;
export const FACTORY_STUDIO_DATA: StudioData = factoryDefaultsJson as StudioData;
