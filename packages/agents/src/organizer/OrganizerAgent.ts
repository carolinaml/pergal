export type OrganizerInput = {
  photoId: string;
  exifTakenAt?: string;
  exifLat?: number;
  exifLng?: number;
};

export function groupByEvent(inputs: OrganizerInput[]) {
  return {
    events: inputs.length > 0 ? [{ eventKey: 'event-1', photoCount: inputs.length }] : []
  };
}
