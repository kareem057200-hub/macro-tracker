import { Platform } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

export type MacroIllustrationKind = 'protein' | 'carbs' | 'fat';

export function MacroIllustration({
  kind,
  color,
  outline,
  size = 26,
}: {
  kind: MacroIllustrationKind;
  color: string;
  outline: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessible={Platform.OS !== 'web' ? false : undefined}>
      {kind === 'protein' ? (
        <G>
          <Path
            d="M32.6 12.8c4.2 3.5 5.7 9.1 3.8 14.1-1.3 3.3-4.1 5.7-7.4 7.3l-7.4 3.5c-4.3 2-9.4.7-12.1-3.2-2.8-4-2.2-9.4 1.3-12.8l5.7-5.5c4.4-4.2 11.3-5 16.1-3.4Z"
            fill={color}
            stroke={outline}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path d="m31.2 32.4 6.1 6.1" stroke={outline} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={38.5} cy={39.5} r={3.8} fill={color} stroke={outline} strokeWidth={1.5} />
          <Circle cx={33.2} cy={42.6} r={3.3} fill={color} stroke={outline} strokeWidth={1.5} />
          <Ellipse cx={18.5} cy={22} rx={5.4} ry={2.3} transform="rotate(-38 18.5 22)" fill="#FFFFFF" opacity={0.36} />
        </G>
      ) : null}

      {kind === 'carbs' ? (
        <G>
          <Path d="M24.4 43c1.2-10.6.5-22.6-.3-37" fill="none" stroke={outline} strokeWidth={2.3} strokeLinecap="round" />
          <Path d="M24.2 36c-4.8-6.1-8.2-10.1-12.1-13.2M24 29c4.8-5.7 8-9.6 12-13M24.3 22c-4.2-4.6-6.9-7.9-9.4-11M23.9 14c3.2-2.9 5.3-5.2 7.5-7.6" fill="none" stroke={outline} strokeWidth={1.6} strokeLinecap="round" />
          <Ellipse cx={15.6} cy={10.8} rx={5.2} ry={2.3} transform="rotate(38 15.6 10.8)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={31.7} cy={8.1} rx={5.1} ry={2.3} transform="rotate(-42 31.7 8.1)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={19} cy={17} rx={5.2} ry={2.4} transform="rotate(42 19 17)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={35.2} cy={16.2} rx={5.2} ry={2.4} transform="rotate(-42 35.2 16.2)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={15.2} cy={24.2} rx={5.2} ry={2.4} transform="rotate(42 15.2 24.2)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={32.4} cy={23.7} rx={5.2} ry={2.4} transform="rotate(-42 32.4 23.7)" fill={color} stroke={outline} strokeWidth={1.2} />
          <Ellipse cx={19.2} cy={31.2} rx={4.8} ry={2.2} transform="rotate(42 19.2 31.2)" fill={color} stroke={outline} strokeWidth={1.2} />
        </G>
      ) : null}

      {kind === 'fat' ? (
        <G>
          <Path
            d="M24 5.5C18.9 13.2 10.8 22.1 10.8 30.7a13.2 13.2 0 0 0 26.4 0C37.2 22.1 29.1 13.2 24 5.5Z"
            fill={color}
            stroke={outline}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Path d="M18.2 31c0-4.1 2-7.7 5-11.2" fill="none" stroke="#FFFFFF" strokeWidth={2.3} strokeLinecap="round" opacity={0.68} />
          <Circle cx={29.5} cy={34} r={2.1} fill="#FFFFFF" opacity={0.58} />
        </G>
      ) : null}
    </Svg>
  );
}
