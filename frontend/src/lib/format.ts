const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', trailingZeroDisplay: 'stripIfInteger' } as Intl.NumberFormatOptions)

// « 24 € », « 12,50 € »
export const formatPrice = (price: number) => euros.format(Number(price))
