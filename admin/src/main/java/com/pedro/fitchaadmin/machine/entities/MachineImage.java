package com.pedro.fitchaadmin.machine.entities;

import java.time.Instant;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Table(name = "tb_machine_images")
@Entity(name = "MachineImage")
@Getter
@NoArgsConstructor
public class MachineImage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "machine_id", nullable = false, length = 16)
    private String machineId;

    @Column(nullable = false, columnDefinition = "text")
    private String url;

    @Column(nullable = false)
    private int position;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public MachineImage(String machineId, String url, int position) {
        this.machineId = machineId;
        this.url = url;
        this.position = position;
    }
}
