import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateFareEstimate,
  validateBookingForm,
  buildBookingWhatsAppUrl,
} from './fareCalculator';

test('one-way fare estimate calculates accurately above minimum slab', () => {
  const res = calculateFareEstimate('oneway', 'sedan', 150);
  assert.equal(res.valid, true);
  assert.equal(res.billableKm, 150);
  assert.equal(res.minKmApplied, false);
  assert.equal(res.ratePerKm, 14);
  assert.equal(res.distanceCharge, 2100);
  assert.equal(res.driverBata, 400);
  assert.equal(res.totalEstimate, 2500);
});

test('one-way fare estimate enforces 130 km minimum slab for short outstation distance', () => {
  const res = calculateFareEstimate('oneway', 'suv', 80);
  assert.equal(res.valid, true);
  assert.equal(res.billableKm, 130);
  assert.equal(res.minKmApplied, true);
  assert.equal(res.distanceCharge, 130 * 18);
  assert.equal(res.driverBata, 500);
  assert.equal(res.totalEstimate, 130 * 18 + 500);
});

test('round trip doubles one-side distance and respects 250 km minimum', () => {
  const shortRt = calculateFareEstimate('roundtrip', 'crysta', 100);
  assert.equal(shortRt.valid, true);
  assert.equal(shortRt.billableKm, 250);
  assert.equal(shortRt.minKmApplied, true);
  assert.equal(shortRt.totalEstimate, 250 * 20 + 500);

  const longRt = calculateFareEstimate('roundtrip', 'crysta', 180);
  assert.equal(longRt.valid, true);
  assert.equal(longRt.billableKm, 360);
  assert.equal(longRt.minKmApplied, false);
  assert.equal(longRt.totalEstimate, 360 * 20 + 500);
});

test('fare estimator rejects invalid distances cleanly', () => {
  assert.equal(calculateFareEstimate('oneway', 'sedan', 0).valid, false);
  assert.equal(calculateFareEstimate('oneway', 'sedan', -25).valid, false);
  assert.equal(calculateFareEstimate('oneway', 'sedan', Number.NaN).valid, false);
});

test('booking form validation enforces required fields and allows optional drop for Hourly Rental', () => {
  const emptyRes = validateBookingForm({
    tripType: 'One-Way Drop',
    pickup: '',
    drop: '',
    dateTime: '',
    vehicle: 'Sedan (4+1)',
  });
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.pickup);
  assert.ok(emptyRes.errors.drop);
  assert.ok(emptyRes.errors.dateTime);

  const hourlyRes = validateBookingForm({
    tripType: 'Hourly Rental',
    pickup: 'Sulur',
    drop: '',
    dateTime: '2026-12-08T09:00',
    vehicle: 'Sedan (4+1)',
  });
  assert.equal(hourlyRes.valid, true);
});

test('WhatsApp booking URL encodes Surya Cabs summary cleanly', () => {
  const url = buildBookingWhatsAppUrl({
    tripType: 'Airport Transfer',
    pickup: 'Coimbatore International Airport',
    drop: 'Sulur',
    dateTime: '2026-12-08T06:30',
    vehicle: 'SUV Ertiga (6+1)',
  });
  assert.ok(url.startsWith('https://wa.me/919092670182?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /Trip Type: Airport Transfer/);
  assert.match(decoded, /Pickup: Coimbatore International Airport/);
  assert.match(decoded, /Drop: Sulur/);
  assert.match(decoded, /Vehicle: SUV Ertiga \(6\+1\)/);
});

test('index.html is self-contained, has valid TaxiService JSON-LD, and includes all required content', () => {
  const htmlPath = path.resolve(process.cwd(), 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // No external CSS/JS/Font/Image CDNs
  assert.doesNotMatch(html, /<link[^>]+href=["']https?:\/\//i);
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:\/\//i);
  assert.doesNotMatch(html, /<img[^>]+src=["']https?:\/\//i);

  // Contact consistency
  assert.ok(html.includes('+91 90926 70182'));
  assert.ok(html.includes('tel:+919092670182'));
  assert.ok(html.includes('https://wa.me/919092670182'));

  // Valid JSON-LD structured data targeting all required Coimbatore localities
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, 'JSON-LD script block must exist');
  const schema = JSON.parse(ldMatch[1]);
  assert.ok(Array.isArray(schema['@type']) && schema['@type'].includes('TaxiService'));
  assert.ok(schema['@type'].includes('LocalBusiness'));
  const servedNames = schema.areaServed.map((a: { name: string }) => a.name);
  for (const place of [
    'Coimbatore',
    'Coimbatore International Airport',
    'Sulur',
    'Gandhipuram',
    'Peelamedu',
    'Singanallur',
    'RS Puram',
  ]) {
    assert.ok(servedNames.includes(place), `JSON-LD areaServed missing ${place}`);
  }

  // All 14 required popular routes
  for (const route of [
    'Coimbatore Airport',
    'Sulur',
    'Ooty',
    'Kodaikanal',
    'Munnar',
    'Valparai',
    'Rameswaram',
    'Palani',
    'Tiruppur',
    'Pollachi',
    'Madurai',
    'Chennai',
    'Bangalore',
    'Kochi Airport',
  ]) {
    assert.ok(html.includes(route), `Missing popular route: ${route}`);
  }

  // Exactly 5 native <details> FAQ items
  const detailsCount = (html.match(/<details class="faq-item"/g) || []).length;
  assert.equal(detailsCount, 5);
});
