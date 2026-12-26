export interface CreditEntry {
  name?: string;
  url?: string;
}

export interface GalleryImageMeta {
  credit1?: CreditEntry;
  credit2?: CreditEntry;
  credit3?: CreditEntry;
  description?: string;
}

export interface ProcessedCredit {
  name: string;
  url?: string;
}

export interface ProcessedGalleryImageMeta {
  year: string;
  credits: ProcessedCredit[];
  description?: string;
}

/**
 * Gallery image metadata registry keyed by filename (e.g. '2020_01_ldgn.jpg', '2018_01_band.jpg').
 * Up to three optional credit entries (each containing name and url) can be specified.
 * The year is automatically extracted from the leading YYYY filename pattern.
 */
export const galleryMetadata: Record<string, GalleryImageMeta> = {
  '2020_01_ldgn.jpg': {
    credit1: { name: 'Patrick Atkins', url: 'https://www.patrickatkins.co.uk/' },
    description: 'Fates Warning — Long Day Good Night album cover artwork (2020)',
  },
  '2018_01_band.jpg': {
    credit1: { name: 'Stephanie Cabral', url: '' },
    description:
      'Fates Warning promotional band portrait — Jim Matheos, Ray Alder, Joey Vera, Bobby Jarzombek, and Mike Abdow',
  },
};

export function getGalleryImageMeta(filename: string): ProcessedGalleryImageMeta {
  const custom = galleryMetadata[filename] || {};

  // Parse YYYY from filename pattern like 2020_01_ldgn.jpg
  const match = filename.match(/^(\d{4})/i) || filename.match(/(\d{4})_\d+/i);
  const year = match ? match[1] : '';

  const rawCredits = [custom.credit1, custom.credit2, custom.credit3];
  const credits: ProcessedCredit[] = [];

  for (const entry of rawCredits) {
    if (entry && entry.name && entry.name.trim().length > 0) {
      credits.push({
        name: entry.name.trim(),
        url: entry.url && entry.url.trim().length > 0 ? entry.url.trim() : undefined,
      });
    }
  }

  const description =
    custom.description && custom.description.trim().length > 0 ? custom.description.trim() : undefined;

  return {
    year,
    credits,
    description,
  };
}
