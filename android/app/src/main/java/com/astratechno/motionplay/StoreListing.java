package com.astratechno.motionplay;

/**
 * One answer to "list": {"items":[{"key","at","kind"?,"value"}],"more"}. When there is more, ask
 * again after the last key. Pure Java (unit tested).
 */
final class StoreListing {
    private final StringBuilder sb = new StringBuilder("{\"items\":[");
    private int count;
    private boolean more;

    /** False when the answer is full: this entry was not taken. */
    boolean add(String key, long at, String kind, String value) {
        if (count == StoreRules.MOST_LISTED
                || (count > 0 && sb.length() + value.length() > StoreRules.MOST_LISTED_CHARS)) {
            more = true;
            return false;
        }
        if (count++ > 0) sb.append(',');
        sb.append("{\"key\":");
        PoseJson.appendString(sb, key);
        sb.append(",\"at\":").append(at);
        if (kind != null) {
            sb.append(",\"kind\":");
            PoseJson.appendString(sb, kind);
        }
        sb.append(",\"value\":");
        PoseJson.appendString(sb, value);
        sb.append('}');
        return true;
    }

    String json() {
        return sb + "],\"more\":" + more + "}";
    }
}
