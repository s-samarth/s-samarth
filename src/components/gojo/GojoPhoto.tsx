import gojo from "@/assets/gojo.webp";

interface GojoPhotoProps {
  /** Tailwind size classes for the picture inside the print. */
  size?: string;
  caption?: string;
  className?: string;
}

/** Gojo as a photo print taped into the notebook, like every picture on the site. */
export const GojoPhoto = ({ size = "h-[104px] w-[88px]", caption, className = "" }: GojoPhotoProps) => (
  <figure className={`print shrink-0 !p-1.5 !pb-2 ${className}`}>
    <img src={gojo} alt="Gojo, Samarth's AI assistant: white hair, round dark glasses" className={`${size} object-cover object-top`} />
    {caption && <figcaption className="label mt-2 px-1 !text-[10px]">{caption}</figcaption>}
  </figure>
);
