import { pluginMeta } from "@namechecker/core/registry"
import { HomeClient } from "@/components/home-client"

export default function Home() {
  return <HomeClient plugins={pluginMeta} />
}
