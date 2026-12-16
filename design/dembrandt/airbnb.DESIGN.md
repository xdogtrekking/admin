---
name: "Airbnb"
description: "Design tokens extracted from https://www.airbnb.com/login?redirect_url=%2Fbecome-a-host"
colors:
  primary: "#DA1249"
  secondary: "#FF385C"
  surface: "#FFFFFF"
  on-surface: "#222222"
typography:
  headline-display:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.43
  headline-lg:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: "-0.44px"
  headline-lg-2:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.43
  body-md:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.18px"
  label-lg:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.25
  body-md-2:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.25
  body-md-3:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
  label-md:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  body-md-4:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  body-md-5:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.29
  label-lg-2:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  label-lg-3:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.29
  headline-lg-3:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  body-md-6:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.43
    fontFeature: "\"salt\""
  headline-md:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.29
  body-md-7:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.23
  body-sm:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.33
  body-sm-2:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.33
  body-sm-3:
    fontFamily: "Airbnb Cereal VF"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.18
    fontFeature: "\"salt\""
spacing:
  xs: "2px"
  sm: "4px"
  md: "5.5px"
  lg: "6px"
  xl: "8px"
  xxl: "10px"
  xxxl: "11px"
  xxxxl: "12px"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "14px"
  full: "9999px"
components:
  input-observed:
    textColor: "{colors.on-surface}"
    rounded: "0px"
    padding: "0px"
    height: "18px"
---

# Design System

## Overview
Design tokens extracted from airbnb.com. The YAML front matter contains machine-readable values observed by Dembrandt when available; the sections below summarize the extracted evidence without redesigning or correcting the source site.

## Colors
- **Primary** (#DA1249): Elected: near-neutral pick replaced by a declared chromatic token (--palette-bg-tertiary-core, --palette-border-brand).
- **Secondary** (#FF385C): Observed color token extracted from the site's palette, semantic CSS, or component styles.
- **Surface** (#FFFFFF): Observed color token extracted from the site's palette, semantic CSS, or component styles.
- **On Surface** (#222222): Observed color token extracted from the site's palette, semantic CSS, or component styles.

## Typography
- **Headline Display**: Airbnb Cereal VF, 28px, bold
- **Headline Lg**: Airbnb Cereal VF, 22px, medium
- **Headline Lg 2**: Airbnb Cereal VF, 21px, bold
- **Body Md**: Airbnb Cereal VF, 20px, semi-bold
- **Label Lg**: Airbnb Cereal VF, 16px, medium
- **Body Md 2**: Airbnb Cereal VF, 16px, medium
- **Font URLs**: https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Arabic_W_Wght.6bee4dd7ab27ef998da2f3a25ae61b48.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Cyril_W_Wght.df06d21e3ece5673610c24f0090979ff.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Deva_W_Wght.b498e56f4d652dd9addb81cdafd7e6d8.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Greek_W_Wght.4eec7b9ea9093264b972a6eb2a7f13b8.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Hebrew_W_Wght.8c6defa083bcccea47d68d872b5a2b0c.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_Italics_W_Wght.bd5e0f97cea11e9264b40656a83357ec.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_ThaiLp_W_Wght.e40f7fff25db11840de609db35118844.woff2, https://a0.muscache.com/airbnb/static/airbnb-dls-web/build/fonts/cereal-variable/AirbnbCerealVF_W_Wght.8816d9e5c3b6a860636193e36b6ac4e4.woff2

## Layout
Observed spacing scale: custom spacing scale.
- **Spacing tokens**: xs 2px, sm 4px, md 5.5px, lg 6px, xl 8px, xxl 10px, xxxl 11px, xxxxl 12px
- **Responsive breakpoints**: 99px, 200px, 220px, 300px, 320px, 330px

## Elevation & Depth
Observed box-shadow styles: color(srgb 0 0 0 / 0.02) 0px 0px 0px 1px, color(srgb 0 0 0 / 0.04) 0px 2px 6px 0px, color(srgb 0 0 0 / 0.1) 0px 4px 8px 0px; color(srgb 0 0 0 / 0.02) 0px 0px 0px 1px, color(srgb 0 0 0 / 0.1) 0px 8px 24px 0px

## Shapes
Observed rounded-corner tokens: sm 4px, md 8px, lg 12px, xl 14px, full 9999px.

## Components
- **Inputs**: Observed sample with 0px radius, 18px height

<!-- dembrandt v0.48.0 -->
