declare module '@tabler/icons-react' {
  import { FC, SVGProps } from 'react';
  
  export interface IconProps extends SVGProps<SVGSVGElement> {
    size?: number | string;
    stroke?: number | string;
  }
  
  export const IconArrowNarrowLeft: FC<IconProps>;
  export const IconArrowNarrowRight: FC<IconProps>;
  export const IconX: FC<IconProps>;
  
  // Add other icons as needed
  const icons: Record<string, FC<IconProps>>;
  export default icons;
}
