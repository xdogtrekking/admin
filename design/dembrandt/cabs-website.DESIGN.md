---
name: "Global Air Travels"
description: "Design tokens extracted from https://globalairtravels.github.io/cabs-website/"
colors:
  primary: "#0B3D91"
  secondary: "#0000EE"
  tertiary: "#F26B1F"
  surface: "#FFFFFF"
  on-surface: "#1A1A1A"
typography:
  headline-display:
    fontFamily: "-apple-system"
    fontSize: "29.6px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.5px"
  body-md:
    fontFamily: "-apple-system"
    fontSize: "16.8px"
    fontWeight: 800
    lineHeight: 1.15
  label-md:
    fontFamily: "-apple-system"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label-lg:
    fontFamily: "-apple-system"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body-md-2:
    fontFamily: "-apple-system"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  headline-md:
    fontFamily: "-apple-system"
    fontSize: "15.2px"
    fontWeight: 700
    lineHeight: 1.5
  label-lg-2:
    fontFamily: "Arial"
    fontSize: "14.4px"
    fontWeight: 600
  body-md-3:
    fontFamily: "Arial"
    fontSize: "14.4px"
    fontWeight: 600
  headline-lg:
    fontFamily: "-apple-system"
    fontSize: "14.4px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.5px"
  label-lg-3:
    fontFamily: "Arial"
    fontSize: "13.6px"
    fontWeight: 600
  body-md-4:
    fontFamily: "Arial"
    fontSize: "13.6px"
    fontWeight: 600
  headline-md-2:
    fontFamily: "-apple-system"
    fontSize: "13.6px"
    fontWeight: 700
    lineHeight: 1.3
  label-md-2:
    fontFamily: "-apple-system"
    fontSize: "13.6px"
    fontWeight: 400
    lineHeight: 1.5
  label-lg-4:
    fontFamily: "Arial"
    fontSize: "13.3333px"
    fontWeight: 400
  label-lg-5:
    fontFamily: "Arial"
    fontSize: "13.2px"
    fontWeight: 700
  body-md-5:
    fontFamily: "-apple-system"
    fontSize: "13.12px"
    fontWeight: 400
    lineHeight: 1.55
  headline-lg-2:
    fontFamily: "-apple-system"
    fontSize: "13.12px"
    fontWeight: 800
    lineHeight: 1.5
  body-md-6:
    fontFamily: "-apple-system"
    fontSize: "12.8px"
    fontWeight: 600
    lineHeight: 1.5
  body-md-7:
    fontFamily: "Arial"
    fontSize: "12.8px"
    fontWeight: 700
  body-md-8:
    fontFamily: "-apple-system"
    fontSize: "12.48px"
    fontWeight: 400
    lineHeight: 1.5
  label-md-3:
    fontFamily: "-apple-system"
    fontSize: "12.48px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "-apple-system"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.5
  label-lg-6:
    fontFamily: "Arial"
    fontSize: "12px"
    fontWeight: 600
  body-sm-2:
    fontFamily: "-apple-system"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  label-lg-7:
    fontFamily: "Arial"
    fontSize: "11.84px"
    fontWeight: 800
    lineHeight: 1
  body-sm-3:
    fontFamily: "-apple-system"
    fontSize: "11.2px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm-4:
    fontFamily: "Arial"
    fontSize: "11.2px"
    fontWeight: 600
  body-sm-5:
    fontFamily: "-apple-system"
    fontSize: "10.4px"
    fontWeight: 600
    lineHeight: 1.5
  body-sm-6:
    fontFamily: "-apple-system"
    fontSize: "10.4px"
    fontWeight: 800
    lineHeight: 1.5
spacing:
  xs: "2.4px"
  sm: "4px"
  md: "5.6px"
  lg: "7.2px"
  xl: "8px"
  xxl: "9.6px"
  xxxl: "10.4px"
  xxxxl: "12px"
rounded:
  sm: "2px"
  md: "4px"
  lg: "6px"
  xl: "8px"
  full: "9999px"
components:
  button-observed:
    backgroundColor: "#F1F5F9"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: "5.6px 12px"
    height: "32px"
  input-observed:
    textColor: "{colors.on-surface}"
    rounded: "0px"
    padding: "0px"
    height: "24px"
---

# Design System

## Overview
Design tokens extracted from globalairtravels.github.io. The YAML front matter contains machine-readable values observed by Dembrandt when available; the sections below summarize the extracted evidence without redesigning or correcting the source site.

## Colors
- **Primary** (#0B3D91): Elected: near-neutral pick replaced by a declared chromatic token (--primary-navy, --border-focus).
- **Secondary** (#0000EE): Observed color token extracted from the site's palette, semantic CSS, or component styles.
- **Tertiary** (#F26B1F): Observed color token extracted from the site's palette, semantic CSS, or component styles.
- **Surface** (#FFFFFF): Observed color token extracted from the site's palette, semantic CSS, or component styles.
- **On Surface** (#1A1A1A): Observed color token extracted from the site's palette, semantic CSS, or component styles.

## Typography
- **Headline Display**: -apple-system, 29.6px, extra-bold
- **Body Md**: -apple-system, 16.8px, extra-bold
- **Label Md**: -apple-system, 16px, regular
- **Label Lg**: -apple-system, 16px, regular
- **Body Md 2**: -apple-system, 16px, regular
- **Headline Md**: -apple-system, 15.2px, bold

## Layout
Observed spacing scale: custom spacing scale.
- **Spacing tokens**: xs 2.4px, sm 4px, md 5.6px, lg 7.2px, xl 8px, xxl 9.6px, xxxl 10.4px, xxxxl 12px
- **Responsive breakpoints**: 479px, 480px, 560px, 640px, 767px, 768px

## Elevation & Depth
Observed box-shadow styles: rgba(0, 0, 0, 0.05) 0px 1px 2px 0px; rgb(255, 255, 255) 0px 0px 0px 2px, rgb(203, 213, 225) 0px 0px 0px 3px; rgba(11, 61, 145, 0.12) 0px 4px 12px 0px

## Shapes
Observed rounded-corner tokens: sm 2px, md 4px, lg 6px, xl 8px, full 9999px.

## Components
- **Buttons**: Observed sample with radius 6px, background #F1F5F9, text #1A1A1A, padding 5.6px 12px, height 32px, border 1px solid rgb(203, 213, 225)
- **Inputs**: Observed sample with 0px radius, 24px height

<!-- dembrandt v0.47.0 -->
