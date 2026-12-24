import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from "typeorm"
import ScheduleCandidate from "./ScheduleCandidate"
import ScheduleResponse from "./ScheduleResponse"
import User from "./User"

@Entity({ name: "schedule_adjustment" })
export class ScheduleAdjustment extends BaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ unique: true })
  linkId!: string

  @Column()
  title!: string

  @Column()
  organizerName!: string

  @Column({ nullable: true })
  description!: string | null

  @Column({ type: "timestamptz", nullable: true })
  responseDeadline!: Date | null

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date

  @Column({ type: "uuid", nullable: true })
  ownerUserId!: string | null

  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "ownerUserId" })
  owner!: Relation<User | null>

  @OneToMany(() => ScheduleCandidate, (candidate) => candidate.adjustment, {
    cascade: true,
    eager: true,
  })
  candidates!: Relation<ScheduleCandidate[]>

  @OneToMany(() => ScheduleResponse, (response) => response.adjustment)
  responses!: Relation<ScheduleResponse[]>
}

export default ScheduleAdjustment
