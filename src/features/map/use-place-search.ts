import { useState } from 'react';
import type * as z from 'zod';
import type { Coordinates } from '@/shared/math/types';
import type { FoundPlaces } from '@/shared/phone/answers';
import { phone } from '@/shared/phone/phone';
import { toast } from '@/shared/ui/toast';
import { parseCoordinates } from './parse-coordinates';

const [ONE_PLACE_ZOOM, COORDINATES_ZOOM] = [14, 15];

export function usePlaceSearch(onFound: (place: Coordinates, zoom: number) => void) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<z.infer<typeof FoundPlaces>>([]);
  const choose = (place: Coordinates): void => {
    setResults([]);
    onFound(place, ONE_PLACE_ZOOM);
  };

  return {
    query,
    setQuery,
    searching,
    results,
    choose,
    search: async (): Promise<void> => {
      const typed = parseCoordinates(query);
      if (typed) {
        onFound(typed, COORDINATES_ZOOM);
      }
      if (typed || searching || query.trim() === '') {
        return;
      }
      setSearching(true);
      const places = await phone.findPlaces(query.trim());
      setSearching(false);
      const [first, second] = places;
      if (!first) {
        toast('Não achei esse lugar. Confira o nome e a internet.');
      } else if (second) {
        setResults(places);
      } else {
        choose(first);
      }
    },
  };
}
