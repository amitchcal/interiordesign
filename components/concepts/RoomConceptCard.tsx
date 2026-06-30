import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RoomConcept } from "@/lib/engines/concept-schema";

export function RoomConceptCard({ room }: { room: RoomConcept }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{room.room_name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">

        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Layout idea</p>
          <p className="text-sm text-slate-700">{room.layout_idea}</p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Key elements</p>
          <div className="flex flex-wrap gap-1.5">
            {room.key_elements.map((el) => (
              <Badge key={el} variant="outline">{el}</Badge>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Lighting</p>
          <p className="text-sm text-slate-700">{room.lighting_concept}</p>
        </div>

        <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3">
          <p className="text-xs font-medium text-indigo-700 uppercase tracking-wide mb-1">Render brief</p>
          <p className="text-xs text-indigo-900 leading-relaxed">{room.render_brief}</p>
        </div>

      </CardContent>
    </Card>
  );
}
