<?php
declare(strict_types=1);

namespace Site;

/** What the short names in the database are called in the dashboard. */
final class Labels
{
    public const STAGES = [
        'new' => 'New', 'contacted' => 'Contacted', 'qualified' => 'Qualified', 'demo' => 'Demo scheduled',
        'quoted' => 'Quotation sent', 'negotiation' => 'Negotiation', 'won' => 'Won', 'lost' => 'Lost',
    ];
    public const OPEN = ['new', 'contacted', 'qualified', 'demo', 'quoted', 'negotiation'];
    public const ROLES = ['owner' => 'Owner', 'manager' => 'Manager', 'agent' => 'Team member'];
    public const ROLE_HELP = [
        'owner' => 'everything, also people, settings, customers and games',
        'manager' => 'all enquiries, demos and quotations, the export, and the figures',
        'agent' => 'only the enquiries given to them',
    ];
    private const KINDS = [
        'demo' => 'Live demo', 'partnership' => 'Partnership', 'contact' => 'Question', 'quote' => 'Price',
    ];
    private const CATEGORIES = [
        'school' => 'School or college', 'play_area' => 'Play area or gaming centre', 'mall' => 'Shopping mall',
        'event_planner' => 'Event planner', 'corporate' => 'Company', 'home' => 'Home', 'entrepreneur' => 'Entrepreneur',
        'distributor' => 'Distributor', 'installer' => 'Installation partner', 'other' => 'Other',
    ];
    private const SOLUTIONS = [
        'schools' => 'Schools and education', 'play-areas' => 'Play areas and gaming centres', 'malls' => 'Shopping malls',
        'events' => 'Events and exhibitions', 'corporate' => 'Corporate entertainment', 'home' => 'Home entertainment',
        'start-business' => 'Starting a business', 'event-partner' => 'Event partner', 'operator' => 'Commercial operator',
        'distributor' => 'Distributor', 'installation' => 'Installation partner', 'international' => 'International partnership',
        'other' => 'Other',
    ];
    public const FORMS = ['quick' => 'Quick enquiry', 'added' => 'Quick enquiry, details added', 'full' => 'Detailed form'];
    private const SETUPS = ['station' => 'Station', 'arena' => 'Arena', 'mega' => 'Mega'];
    private const FIELDS = [
        'kind' => 'about', 'solution' => 'interested in', 'setup' => 'installation', 'category' => 'they are', 'region' => 'state',
        'existing' => 'present business', 'timeline' => 'when', 'contact_by' => 'how to answer', 'calculator' => 'calculation',
    ];
    private const SPACES = [
        'under_10' => 'Under 10 m²', '10_25' => '10 to 25 m²', '25_60' => '25 to 60 m²', 'over_60' => 'Over 60 m²',
        'unsure' => 'Not sure',
    ];
    private const BUDGETS = [
        'exploring' => 'Still exploring', 'under_2l' => 'Under ₹2 lakh', '2l_5l' => '₹2 to 5 lakh',
        '5l_15l' => '₹5 to 15 lakh', '15l_50l' => '₹15 to 50 lakh', 'over_50l' => 'Over ₹50 lakh',
    ];
    private const TIMELINES = [
        'now' => 'As soon as possible', '1_3' => '1 to 3 months', '3_6' => '3 to 6 months', 'later' => 'Later',
        'unsure' => 'Not sure',
    ];
    private const CONTACT = ['email' => 'E-mail', 'phone' => 'Phone', 'whatsapp' => 'WhatsApp'];
    private const MODELS = [
        'gaming-centre' => 'Gaming centre', 'event-rental' => 'Event rental', 'school-installation' => 'School installation',
        'mall-attraction' => 'Mall attraction',
    ];
    public const INPUTS = [
        'investment' => 'Equipment investment', 'stations' => 'Stations', 'price' => 'Price per session or event',
        'sessionsPerDay' => 'Paid sessions a day', 'eventsPerMonth' => 'Events a month', 'daysPerMonth' => 'Operating days a month',
        'rental' => 'Equipment rental', 'staff' => 'Employees', 'venue' => 'Venue', 'software' => 'Software licences',
        'maintenance' => 'Maintenance', 'marketing' => 'Marketing', 'other' => 'Other costs',
    ];
    public const RESULTS = [
        'monthlyRevenue' => 'Revenue a month', 'annualRevenue' => 'Revenue a year', 'monthlySurplus' => 'Surplus a month',
        'annualSurplus' => 'Surplus a year', 'breakEvenSessionsPerDay' => 'Break-even sessions a day',
        'paybackMonths' => 'Payback in months',
    ];
    public const DEMO_HOW = ['visit' => 'At their place', 'here' => 'At our place', 'online' => 'Online', 'event' => 'At an event'];
    public const DEMO_STATES = ['planned' => 'Planned', 'done' => 'Done', 'missed' => 'They did not come', 'cancelled' => 'Cancelled'];
    public const QUOTE_STATES = [
        'draft' => 'Draft', 'sent' => 'Sent', 'accepted' => 'Accepted', 'declined' => 'Declined',
    ];
    public const ITEM_KINDS = [
        'hardware' => 'Hardware', 'software' => 'Software licence', 'installation' => 'Installation', 'service' => 'Service',
    ];

    public static function __callStatic(string $what, array $args): string
    {
        $list = match ($what) {
            'stage' => self::STAGES, 'role' => self::ROLES, 'kind' => self::KINDS, 'category' => self::CATEGORIES,
            'solution' => self::SOLUTIONS, 'form' => self::FORMS, 'setup' => self::SETUPS, 'field' => self::FIELDS, 'space' => self::SPACES, 'budget' => self::BUDGETS,
            'timeline' => self::TIMELINES, 'contactBy' => self::CONTACT, 'model' => self::MODELS,
            'demoHow' => self::DEMO_HOW, 'demoState' => self::DEMO_STATES, 'quoteState' => self::QUOTE_STATES,
            'itemKind' => self::ITEM_KINDS,
        };
        // A name that was added to the contract later still shows, if not nicely.
        return $list[$args[0]] ?? ($args[0] === '' ? '' : ($what === 'field' ? strtr((string) $args[0], '_', ' ') : ucfirst(strtr((string) $args[0], '_-', '  '))));
    }

    /** What was chosen from a list, in words; anything else as it stands. */
    public static function value(string $field, string $v): string
    {
        return match ($field) {
            'kind', 'solution', 'setup', 'category', 'space', 'budget', 'timeline' => self::__callStatic($field, [$v]),
            'contact_by' => self::__callStatic('contactBy', [$v]),
            'country' => self::country($v),
            default => $v,
        };
    }

    /** A quick enquiry does not ask what it is about. @param array<string,mixed> $lead */
    public static function about(array $lead): string
    {
        return ($lead['form'] ?? 'full') === 'quick' && $lead['kind'] === 'contact' ? 'Quick enquiry, no more said yet' : self::__callStatic('kind', [$lead['kind']]);
    }

    public static function country(string $code): string
    {
        if ($code === '') {
            return '';
        }
        $name = class_exists(\Locale::class) ? \Locale::getDisplayRegion('-' . $code, 'en') : '';
        return $name !== '' ? $name : $code;
    }
}
