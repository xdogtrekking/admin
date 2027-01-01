type BrandMarkProps = {
  size: number;
};

/** Colour XD mark. Glacier Teal ring and Deep Slate monogram. */
export function BrandMark({ size }: BrandMarkProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 260" width={size} height={size} aria-hidden>
      <g fill="#0E6F73">
        <path
          fillRule="evenodd"
          d="M130 27c32 0 51 18 68 35 14 17 23.5 40 23.5 68s-8.5 55-22.5 69c-16 16-37 34-69 34C73.1 233 27 186.9 27 130S73.1 27 130 27Zm0 15C81.4 42 42 81.4 42 130s39.4 88 88 88 88-39.4 88-88-39.4-88-88-88Z"
        />
        <path d="M164 32c21 7 37 19 49 36-9-9-23-20-42-28Z" />
        <path d="M181 38c14 7 26 16 35 27-8-7-19-16-32-23Z" />
        <path d="M224 154c-3 21-14 42-32 57 12-14 23-32 28-52Z" />
        <path d="M226 164c-4 17-12 32-24 44 9-12 16-26 21-41Z" />
        <circle cx="123" cy="102" r="12.5" />
        <circle cx="138" cy="82" r="8" />
        <circle cx="121" cy="73" r="4.3" />
      </g>
      <path
        fill="#131B1C"
        d="M67 102h20l12 16.9 8-11.2A17 17 0 0 0 119.2 118.6L109 133l11.7 16.5H160c13 0 21-6.5 21-16.5s-8-16.5-21-16.5h-28.1A17 17 0 0 0 140 102h20c24 0 38 12 38 31s-14 31-38 31h-49l-12-16.9L87 164H67l22-31Z"
      />
    </svg>
  );
}
