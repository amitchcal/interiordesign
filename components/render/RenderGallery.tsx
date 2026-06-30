'use client'

import { RenderBriefCard } from './RenderBriefCard'
import type { RenderBrief, RenderStatus } from '@/types/render'

// Standard room list derived from common Indian residential layouts
const ROOM_PRESETS = [
  { room: 'living_room',      roomLabel: 'Living Room'      },
  { room: 'master_bedroom',   roomLabel: 'Master Bedroom'   },
  { room: 'kitchen',          roomLabel: 'Kitchen'          },
  { room: 'master_bathroom',  roomLabel: 'Master Bathroom'  },
  { room: 'dining_area',      roomLabel: 'Dining Area'      },
  { room: 'kids_bedroom',     roomLabel: 'Kids Bedroom'     },
  { room: 'pooja_room',       roomLabel: 'Pooja Room'       },
  { room: 'home_office',      roomLabel: 'Home Office'      },
]

interface ExistingJob {
  room:       string
  jobId:      string
  status:     RenderStatus
  output_url: string | null
}

interface Props {
  projectId:     string
  baseBrief:     Partial<RenderBrief>
  existingJobs?: ExistingJob[]
  /** Only show rooms relevant to the space type; if empty, show first 4 */
  activeRooms?:  string[]
}

export function RenderGallery({ projectId, baseBrief, existingJobs = [], activeRooms }: Props) {
  const rooms = activeRooms && activeRooms.length > 0
    ? ROOM_PRESETS.filter((r) => activeRooms.includes(r.room))
    : ROOM_PRESETS.slice(0, 4)

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Room renders</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Generate AI renders for each room. Add mood or instructions to customise.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {rooms.map(({ room, roomLabel }) => {
          const job = existingJobs.find((j) => j.room === room)
          return (
            <RenderBriefCard
              key={room}
              projectId={projectId}
              room={room}
              roomLabel={roomLabel}
              brief={baseBrief}
              existingJob={job ?? null}
            />
          )
        })}
      </div>
    </section>
  )
}
