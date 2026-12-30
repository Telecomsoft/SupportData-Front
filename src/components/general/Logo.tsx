import type { CSSProperties } from 'react'

export default function Logo({ size, tile = false, style }: { size: number; tile?: boolean; style?: CSSProperties }) {
   return (
      <img
         src="/icons/telecomsoft-support.svg"
         alt="پشتیبانی تلکام سافت"
         width={size}
         height={size}
         style={{
            display: 'block', flexShrink: 0, objectFit: 'contain', boxSizing: 'border-box',
            ...(tile && { background: '#fff', borderRadius: '24%', padding: size * 0.08 }),
            ...style,
         }}
      />
   )
}
