export type AdSortOption =
  | "newest"
  | "nearby"
  | "price_low"
  | "price_high";

export type SortableCity = {
  id: number;
  latitude: number | null;
  longitude: number | null;
};

export type SortableAd = {
  city_id: number | null;
  price: number | null;
  currency: string;
  created_at: string;
};

function getDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return (
    2 *
    earthRadiusKm *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

function getPriceInUsd(
  ad: SortableAd,
  usdSypRate: number
): number | null {
  if (ad.price == null || !Number.isFinite(Number(ad.price))) {
    return null;
  }

  const price = Number(ad.price);

  if (ad.currency === "USD") {
    return price;
  }

  if (ad.currency === "SYP" && usdSypRate > 0) {
    return price / usdSypRate;
  }

  return null;
}

export function sortAds<T extends SortableAd>(
  ads: T[],
  option: AdSortOption,
  cities: SortableCity[],
  userCityId: number | null,
  usdSypRate: number
): T[] {
  const indexedAds = ads.map((ad, index) => ({ ad, index }));

  if (option === "newest") {
    return indexedAds
      .sort((a, b) => {
        const dateDifference =
          new Date(b.ad.created_at).getTime() -
          new Date(a.ad.created_at).getTime();

        return dateDifference || a.index - b.index;
      })
      .map(({ ad }) => ad);
  }

  if (option === "nearby") {
    const userCity = cities.find((city) => city.id === userCityId);

    if (
      !userCity ||
      userCity.latitude == null ||
      userCity.longitude == null
    ) {
      return sortAds(ads, "newest", cities, userCityId, usdSypRate);
    }

    return indexedAds
      .sort((a, b) => {
        const getDistance = (ad: T): number => {
          if (ad.city_id == null) return Infinity;

          const city = cities.find((item) => item.id === ad.city_id);

          if (
            !city ||
            city.latitude == null ||
            city.longitude == null
          ) {
            return Infinity;
          }

          return getDistanceKm(
            userCity.latitude!,
            userCity.longitude!,
            city.latitude,
            city.longitude
          );
        };

        const distanceDifference =
          getDistance(a.ad) - getDistance(b.ad);

        if (distanceDifference !== 0) {
          return distanceDifference;
        }

        const dateDifference =
          new Date(b.ad.created_at).getTime() -
          new Date(a.ad.created_at).getTime();

        return dateDifference || a.index - b.index;
      })
      .map(({ ad }) => ad);
  }

  return indexedAds
    .sort((a, b) => {
      const priceA = getPriceInUsd(a.ad, usdSypRate);
      const priceB = getPriceInUsd(b.ad, usdSypRate);

      if (priceA == null && priceB == null) {
        return a.index - b.index;
      }

      if (priceA == null) return 1;
      if (priceB == null) return -1;

      const difference =
        option === "price_low"
          ? priceA - priceB
          : priceB - priceA;

      return difference || a.index - b.index;
    })
    .map(({ ad }) => ad);
}
